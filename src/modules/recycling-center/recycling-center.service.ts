import { RecyclingCenter } from './recycling-center.model';

const listActive = async () => {
  const centers = await RecyclingCenter.find({ isActive: true }).sort({ name: 1 }).select('name address city').lean();
  return centers.map((center) => ({
    _id: center._id.toString(),
    name: center.name,
    address: center.address,
    city: center.city,
  }));
};

export const RecyclingCenterService = { listActive };
