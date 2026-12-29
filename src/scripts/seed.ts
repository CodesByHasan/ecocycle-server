import { connectDB, disconnectDB } from '../config/db';
import { Area } from '../modules/area/area.model';
import { Category } from '../modules/category/category.model';
import { RecyclingCenter } from '../modules/recycling-center/recycling-center.model';

import { DEFAULT_CATEGORY_IMAGES } from '../modules/category/category.defaults';

const categories = [
  { name: 'Plastic', description: 'Clean plastic bottles, containers and packaging suitable for recycling.', imageUrl: DEFAULT_CATEGORY_IMAGES.plastic, acceptedExamples: ['PET bottles', 'Food containers', 'Shampoo bottles'], pricePerKg: 15 },
  { name: 'Paper', description: 'Newspapers, cardboard, office paper and magazines kept dry and clean.', imageUrl: DEFAULT_CATEGORY_IMAGES.paper, acceptedExamples: ['Newspapers', 'Cardboard boxes', 'Office paper'], pricePerKg: 10 },
  { name: 'Glass', description: 'Glass bottles and jars. Please remove lids and rinse before pickup.', imageUrl: DEFAULT_CATEGORY_IMAGES.glass, acceptedExamples: ['Bottles', 'Jars', 'Beverage glass'], pricePerKg: 6 },
  { name: 'Metal', description: 'Aluminium cans, steel containers and scrap metal items.', imageUrl: DEFAULT_CATEGORY_IMAGES.metal, acceptedExamples: ['Aluminium cans', 'Steel tins', 'Scrap metal'], pricePerKg: 30 },
  { name: 'Electronics', description: 'Small electronic waste such as chargers, cables and old phones.', imageUrl: DEFAULT_CATEGORY_IMAGES.electronics, acceptedExamples: ['Chargers', 'Cables', 'Old phones'], pricePerKg: 45 },
];

const areas = [
  { name: 'Khilgaon', city: 'Dhaka', description: 'Khilgaon and nearby neighbourhoods.' },
  { name: 'Dhanmondi', city: 'Dhaka', description: 'Dhanmondi residential and commercial zone.' },
  { name: 'Mirpur', city: 'Dhaka', description: 'Mirpur DOHS, Pallabi and surrounding areas.' },
  { name: 'Uttara', city: 'Dhaka', description: 'Uttara sectors 1 to 18.' },
  { name: 'Agrabad', city: 'Chattogram', description: 'Agrabad commercial area.' },
];

const centers = [
  { name: 'Dhaka Green Recycling Hub', address: 'Tejgaon Industrial Area', city: 'Dhaka' },
  { name: 'Metro Plastic Recovery Center', address: 'Mirpur Section 12', city: 'Dhaka' },
  { name: 'Port City Recycling Plant', address: 'Kalurghat Industrial Area', city: 'Chattogram' },
];

// Idempotent: existing records are left untouched, so the script is safe to re-run.
const run = async (): Promise<void> => {
  await connectDB();

  try {
    await Promise.all([
      ...categories.map((item) => Category.updateOne({ name: item.name }, { $setOnInsert: { ...item, isActive: true } }, { upsert: true })),
      // Repair rows seeded earlier with placeholder images; admin-uploaded images are left untouched.
      ...categories.map((item) =>
        Category.updateOne({ name: item.name, imageUrl: /placehold\.co/ }, { $set: { imageUrl: item.imageUrl } })
      ),
      ...areas.map((item) => Area.updateOne({ name: item.name, city: item.city }, { $setOnInsert: { ...item, isActive: true } }, { upsert: true })),
      ...centers.map((item) => RecyclingCenter.updateOne({ name: item.name }, { $setOnInsert: { ...item, isActive: true } }, { upsert: true })),
    ]);

    console.log(`Seeded ${categories.length} categories, ${areas.length} areas, ${centers.length} recycling centers.`);
  } finally {
    await disconnectDB();
  }
};

run().catch((error: unknown) => {
  console.error('Seed failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
