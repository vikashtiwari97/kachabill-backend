const { getMessaging } = require('firebase-admin/messaging');

const sendAdminNotification = async (title, body) => {
    try {
        const message = {
            notification: { title, body },
            topic: 'admin_notifications' 
        };
        const response = await getMessaging().send(message);
        console.log('Successfully sent notification to Admin:', response);
    } catch (error) {
        console.error('Error sending notification:', error.message);
    }
};

module.exports = { sendAdminNotification };