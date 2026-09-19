const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const helmet = require('helmet'); // Security header
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middlewares/errorMiddleware');
require('./config/firebase');

// 1. CRON KO IMPORT KARO
const cron = require('node-cron');

// 2. COMPANY MODEL KO IMPORT KARO (Apna path verify kar lena)
const CompanyModel = require('./models/company/Company'); 

dotenv.config();
connectDB();

const app = express();

// Middlewares (Helmet aur Cors scale karne me security dete hain)
app.use(helmet());
app.use(cors());
app.use(express.json());

// Import Route Files
const fileRoutes = require('./routes/fileRoutes');
// Iska naam 'Company' se change karke 'companyRoutes' kar diya taaki model ke sath mix na ho
const companyRoutes = require('./routes/company/companyRoutes'); 
const payu =  require('./routes/PayU/paymentRoutes');
const customercreate = require('./routes/customer/customerRoutes');
const item = require('./routes/item/itemRoutes');
const itemtype = require('./routes/item/itemTypeRoutes');
const bill = require('./routes/bill/billRoutes');
const legderbook = require('./routes/ledger/ledgerRoutes')

app.use('/api/files', fileRoutes);
app.use('/api/company', companyRoutes); // Yahan bhi update kiya
app.use('/api/payu', payu);
app.use('/api/customer', customercreate);
app.use('/api/item', item);
app.use('/api/itemtype', itemtype);
app.use('/api/bill', bill);
app.use('/api/ledger', legderbook);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

// Cron Job Logic
cron.schedule('0 0 * * *', async () => {
    console.log('Running daily subscription check...');
    try {
        const currentDate = new Date();

        // Yahan route ki jagah 'CompanyModel' use karenge
        const expiredCompanies = await CompanyModel.find({
            isPayment: true,
            subscriptionExpiry: { $lt: currentDate } 
        });

        if (expiredCompanies.length > 0) {
            // Un sabka isPayment bulk me false kardo
            await CompanyModel.updateMany(
                { _id: { $in: expiredCompanies.map(c => c._id) } },
                { $set: { isPayment: false } }
            );
            console.log(`${expiredCompanies.length} companies' subscription expired today.`);
        } else {
            console.log('No subscriptions expired today.');
        }
    } catch (error) {
        console.error('Error in running cron job:', error.message);
    }
});