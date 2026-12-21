import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { MongoFilter, buildPagination, exactRegex, parseSort, searchRegex, skipFor } from '../../utils/pagination';
import { CollectionRequest } from '../request/request.model';
import { IArea } from './area.interface';
import { Area } from './area.model';
import { AdminListAreasQuery, CreateAreaInput, ListPublicAreasQuery, UpdateAreaInput } from './area.validation';

type AreaDoc = IArea & { _id: Types.ObjectId };

const toResponse = (area: AreaDoc) => ({
  _id: area._id.toString(),
  name: area.name,
  city: area.city,
  description: area.description,
  isActive: area.isActive,
  createdAt: area.createdAt ?? null,
  updatedAt: area.updatedAt ?? null,
});

const findOrThrow = async (id: string): Promise<AreaDoc> => {
  const area = await Area.findById(id).lean();
  if (!area) throw new AppError(404, 'Area not found', ERROR_CODES.NOT_FOUND);
  return area as AreaDoc;
};

const assertUnique = async (name: string, city: string, excludeId?: string): Promise<void> => {
  const filter: MongoFilter = { name: exactRegex(name), city: exactRegex(city) };
  if (excludeId) filter._id = { $ne: new Types.ObjectId(excludeId) };

  if (await Area.exists(filter)) {
    throw new AppError(409, 'This area already exists in the selected city', ERROR_CODES.DUPLICATE_RESOURCE, [
      { field: 'name', message: 'Area already exists in this city' },
    ]);
  }
};

/** Public: active service areas, used by the pickup request form. */
const listPublic = async (query: ListPublicAreasQuery) => {
  const filter: MongoFilter = { isActive: true };
  if (query.city) filter.city = exactRegex(query.city);

  const areas = await Area.find(filter).sort({ city: 1, name: 1 }).lean();
  return areas.map((area) => toResponse(area as AreaDoc));
};

const listAdmin = async (query: AdminListAreasQuery) => {
  const filter: MongoFilter = {};
  if (query.status) filter.isActive = query.status === 'active';
  if (query.search) {
    const pattern = searchRegex(query.search);
    filter.$or = [{ name: pattern }, { city: pattern }];
  }

  const [areas, total] = await Promise.all([
    Area.find(filter).sort(parseSort(query.sort)).skip(skipFor(query)).limit(query.limit).lean(),
    Area.countDocuments(filter),
  ]);

  return { data: areas.map((area) => toResponse(area as AreaDoc)), pagination: buildPagination(query, total) };
};

const getAdmin = async (id: string) => toResponse(await findOrThrow(id));

const create = async (input: CreateAreaInput) => {
  await assertUnique(input.name, input.city);
  const area = await Area.create(input);
  return toResponse(area.toObject() as AreaDoc);
};

const update = async (id: string, input: UpdateAreaInput) => {
  const current = await findOrThrow(id);
  if (input.name || input.city) await assertUnique(input.name ?? current.name, input.city ?? current.city, id);

  const area = await Area.findByIdAndUpdate(id, { $set: input }, { new: true, runValidators: true }).lean();
  if (!area) throw new AppError(404, 'Area not found', ERROR_CODES.NOT_FOUND);
  return toResponse(area as AreaDoc);
};

/** Deletes an unused area; an area already used by requests is deactivated instead. */
const remove = async (id: string): Promise<{ deleted: boolean; deactivated: boolean }> => {
  await findOrThrow(id);

  if (await CollectionRequest.exists({ 'pickup.areaId': new Types.ObjectId(id) })) {
    await Area.updateOne({ _id: id }, { $set: { isActive: false } });
    return { deleted: false, deactivated: true };
  }

  await Area.deleteOne({ _id: id });
  return { deleted: true, deactivated: false };
};

export const AreaService = { listPublic, listAdmin, getAdmin, create, update, remove };
