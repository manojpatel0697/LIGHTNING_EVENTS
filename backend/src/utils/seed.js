const User = require('../models/User');

const seedAdmin = async () => {
  try {
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@eventmanagement.com';
    const existingAdmin = await User.findOne({ email: adminEmail });

    if (!existingAdmin) {
      await User.create({
        name: 'Admin',
        email: adminEmail,
        password: process.env.ADMIN_PASSWORD || 'Admin@123456',
        phone: '+919999999999',
        role: 'admin',
      });
      console.log(`✅ Admin user seeded: ${adminEmail}`);
    }
  } catch (error) {
    console.error('Seed error:', error.message);
  }
};

module.exports = { seedAdmin };
