import { connectDB, disconnectDB } from '../config/db';
import { Area } from '../modules/area/area.model';
import { Category } from '../modules/category/category.model';
import { RecyclingCenter } from '../modules/recycling-center/recycling-center.model';

const placeholder = (label: string, hex: string) => `https://placehold.co/600x400/${hex}/ffffff?text=${label}`;

const categories = [
  { name: 'Plastic', description: 'Clean plastic bottles, containers and packaging suitable for recycling.', imageUrl: placeholder('Plastic', '15803d'), acceptedExamples: ['PET bottles', 'Food containers', 'Shampoo bottles'], pricePerKg: 15 },
  { name: 'Paper', description: 'Newspapers, cardboard, office paper and magazines kept dry and clean.', imageUrl: placeholder('Paper', '0f766e'), acceptedExamples: ['Newspapers', 'Cardboard boxes', 'Office paper'], pricePerKg: 10 },
  { name: 'Glass', description: 'Glass bottles and jars. Please remove lids and rinse before pickup.', imageUrl: placeholder('Glass', '0369a1'), acceptedExamples: ['Bottles', 'Jars', 'Beverage glass'], pricePerKg: 6 },
  { name: 'Metal', description: 'Aluminium cans, steel containers and scrap metal items.', imageUrl: placeholder('Metal', '475569'), acceptedExamples: ['Aluminium cans', 'Steel tins', 'Scrap metal'], pricePerKg: 30 },
  { name: 'Electronics', description: 'Small electronic waste such as chargers, cables and old phones.', imageUrl: placeholder('E-Waste', '7c3aed'), acceptedExamples: ['Chargers', 'Cables', 'Old phones'], pricePerKg: 45 },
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
