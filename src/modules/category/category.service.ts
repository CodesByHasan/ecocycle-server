import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { MongoFilter, buildPagination, exactRegex, parseSort, searchRegex, skipFor } from '../../utils/pagination';
import { CollectionRequest } from '../request/request.model';
import { categoryImageUrl } from './category.defaults';
import { ICategory } from './category.interface';
import { Category } from './category.model';
import {
  AdminListCategoriesQuery,
  CreateCategoryInput,
  ListPublicCategoriesQuery,
  UpdateCategoryInput,
} from './category.validation';

type CategoryDoc = ICategory & { _id: Types.ObjectId };

const toResponse = (category: CategoryDoc) => ({
  _id: category._id.toString(),
  name: category.name,
  description: category.description,
  imageUrl: categoryImageUrl(category.name, category.imageUrl),
  acceptedExamples: category.acceptedExamples,
  pricePerKg: category.pricePerKg,
  isActive: category.isActive,
  createdAt: category.createdAt ?? null,
  updatedAt: category.updatedAt ?? null,
});

const findOrThrow = async (id: string): Promise<CategoryDoc> => {
  const category = await Category.findById(id).lean();
  if (!category) throw new AppError(404, 'Category not found', ERROR_CODES.NOT_FOUND);
  return category as CategoryDoc;
};

const assertNameAvailable = async (name: string, excludeId?: string): Promise<void> => {
  const filter: MongoFilter = { name: exactRegex(name) };
  if (excludeId) filter._id = { $ne: new Types.ObjectId(excludeId) };

  if (await Category.exists(filter)) {
    throw new AppError(409, 'A category with this name already exists', ERROR_CODES.DUPLICATE_RESOURCE, [
      { field: 'name', message: 'This name is already in use' },
    ]);
  }
};

/** Public: active categories only. */
const listPublic = async (query: ListPublicCategoriesQuery) => {
  const filter: MongoFilter = { isActive: true };
  if (query.search) filter.name = searchRegex(query.search);

  const categories = await Category.find(filter).sort({ name: 1 }).lean();
  return categories.map((category) => toResponse(category as CategoryDoc));
};

const getPublic = async (id: string) => {
  const category = await Category.findOne({ _id: id, isActive: true }).lean();
  if (!category) throw new AppError(404, 'Category not found', ERROR_CODES.NOT_FOUND);
  return toResponse(category as CategoryDoc);
};

const listAdmin = async (query: AdminListCategoriesQuery) => {
  const filter: MongoFilter = {};
  if (query.status) filter.isActive = query.status === 'active';
  if (query.search) filter.name = searchRegex(query.search);

  const [categories, total] = await Promise.all([
    Category.find(filter).sort(parseSort(query.sort)).skip(skipFor(query)).limit(query.limit).lean(),
    Category.countDocuments(filter),
  ]);

  return {
    data: categories.map((category) => toResponse(category as CategoryDoc)),
    pagination: buildPagination(query, total),
  };
};

const getAdmin = async (id: string) => toResponse(await findOrThrow(id));

const create = async (input: CreateCategoryInput) => {
  await assertNameAvailable(input.name);
  const category = await Category.create(input);
  return toResponse(category.toObject() as CategoryDoc);
};

/** Price edits only affect new requests: requests keep their own price snapshot. */
const update = async (id: string, input: UpdateCategoryInput) => {
  await findOrThrow(id);
  if (input.name) await assertNameAvailable(input.name, id);

  const category = await Category.findByIdAndUpdate(id, { $set: input }, { new: true, runValidators: true }).lean();
  if (!category) throw new AppError(404, 'Category not found', ERROR_CODES.NOT_FOUND);
  return toResponse(category as CategoryDoc);
};

/** Deletes an unused category; a category already used by requests is deactivated instead. */
const remove = async (id: string): Promise<{ deleted: boolean; deactivated: boolean }> => {
  await findOrThrow(id);

  if (await CollectionRequest.exists({ 'items.categoryId': new Types.ObjectId(id) })) {
    await Category.updateOne({ _id: id }, { $set: { isActive: false } });
    return { deleted: false, deactivated: true };
  }

  await Category.deleteOne({ _id: id });
  return { deleted: true, deactivated: false };
};

export const CategoryService = { listPublic, getPublic, listAdmin, getAdmin, create, update, remove };
