const functions = require('@google-cloud/functions-framework');
const { Firestore } = require('@google-cloud/firestore');
const axios = require('axios');

const firestore = new Firestore();

// This is a placeholder and should be configured via environment variables
const RESTAURANT_SERVICE_URL = process.env.RESTAURANT_SERVICE_URL;

functions.cloudEvent('processOrder', async (cloudEvent) => {
    // The Pub/Sub message is passed as the cloudEvent object
    const base64data = cloudEvent.data.message.data;
    const message = base64data ? Buffer.from(base64data, 'base64').toString() : null;
    
    if (!message) {
        console.error('Empty message received.');
        return;
    }

    try {
        const { eventType, data } = JSON.parse(message);

        if (eventType === 'ORDER_CREATED') {
            console.log(`Processing ORDER_CREATED event for orderId: ${data.orderId}`);

            // 1. Update order status to PROCESSING
            const orderRef = firestore.collection('orders').doc(data.orderId);
            await orderRef.update({ 
                status: 'PROCESSING',
                updatedAt: new Date().toISOString()
            });

            // 2. Invoke the Restaurant Service
            // In a real system, you might use another Pub/Sub topic here,
            // but a direct invocation is fine for this example.
            if (!RESTAURANT_SERVICE_URL) {
                throw new Error("RESTAURANT_SERVICE_URL is not set.");
            }
            
            await axios.post(RESTAURANT_SERVICE_URL, {
                orderId: data.orderId
            });

            console.log(`Successfully invoked Restaurant Service for orderId: ${data.orderId}`);
        } else {
            console.log(`Ignoring event type: ${eventType}`);
        }
    } catch (error) {
        console.error('Error processing order event:', error.message);
        // Optionally, implement a retry mechanism or move the message to a dead-letter queue.
    }
});
