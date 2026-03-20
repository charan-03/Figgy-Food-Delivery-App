const functions = require('@google-cloud/functions-framework');
const { Firestore } = require('@google-cloud/firestore');
const axios = require('axios');

const firestore = new Firestore();

// This is a placeholder and should be configured via environment variables
const DELIVERY_SERVICE_URL = process.env.DELIVERY_SERVICE_URL;

functions.http('restaurantAction', async (req, res) => {
    const { orderId } = req.body;

    if (!orderId) {
        return res.status(400).send({ message: 'Missing orderId.' });
    }

    try {
        const orderRef = firestore.collection('orders').doc(orderId);
        
        // Simulate restaurant action (75% chance of acceptance)
        const isAccepted = Math.random() < 0.75;
        const newStatus = isAccepted ? 'ACCEPTED' : 'REJECTED';

        await orderRef.update({
            status: newStatus,
            updatedAt: new Date().toISOString()
        });

        console.log(`Order ${orderId} has been ${newStatus}.`);

        // If accepted, trigger the Delivery Service
        if (isAccepted) {
            if (!DELIVERY_SERVICE_URL) {
                throw new Error("DELIVERY_SERVICE_URL is not set.");
            }
            await axios.post(DELIVERY_SERVICE_URL, { orderId });
            console.log(`Successfully invoked Delivery Service for orderId: ${orderId}`);
        }

        res.status(200).send({ message: `Order ${newStatus}.` });

    } catch (error) {
        console.error(`Error in restaurant action for order ${orderId}:`, error.message);
        res.status(500).send({ message: 'Internal Server Error' });
    }
});
