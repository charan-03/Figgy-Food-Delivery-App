const functions = require('@google-cloud/functions-framework');
const { Firestore } = require('@google-cloud/firestore');
const { CloudTasksClient } = require('@google-cloud/tasks');

const firestore = new Firestore();
const tasksClient = new CloudTasksClient();

// Configuration - replace with your project and location details
const PROJECT_ID = process.env.GCP_PROJECT;
const LOCATION = 'us-central1'; // Choose a location for your Cloud Tasks queue
const QUEUE_NAME = 'delivery-simulation-queue';
const MARK_DELIVERED_URL = process.env.MARK_DELIVERED_URL; // URL of the markOrderAsDelivered function

/**
 * Assigns a delivery agent and schedules a Cloud Task to simulate delivery.
 */
functions.http('assignAgentAndScheduleDelivery', async (req, res) => {
    const { orderId } = req.body;

    if (!orderId) {
        return res.status(400).send({ message: 'Missing orderId.' });
    }

    try {
        const orderRef = firestore.collection('orders').doc(orderId);
        const deliveryAgentId = `agent-${Math.floor(1000 + Math.random() * 9000)}`;

        // 1. Update order status to ASSIGNED
        await orderRef.update({
            status: 'ASSIGNED',
            deliveryAgentId: deliveryAgentId,
            updatedAt: new Date().toISOString()
        });

        console.log(`Assigned agent ${deliveryAgentId} to order ${orderId}.`);

        // 2. Create a Cloud Task to simulate delivery
        const deliveryTime = 5; // Simulate a 5-minute delivery
        const deliveryTimestamp = (Date.now() / 1000) + deliveryTime * 60;

        const task = {
            httpRequest: {
                httpMethod: 'POST',
                url: MARK_DELIVERED_URL,
                headers: { 'Content-Type': 'application/json' },
                body: Buffer.from(JSON.stringify({ orderId })).toString('base64'),
            },
            scheduleTime: {
                seconds: deliveryTimestamp
            }
        };

        const request = {
            parent: tasksClient.queuePath(PROJECT_ID, LOCATION, QUEUE_NAME),
            task: task,
        };

        await tasksClient.createTask(request);
        console.log(`Scheduled delivery simulation for order ${orderId}.`);

        res.status(200).send({ message: `Agent assigned and delivery scheduled for order ${orderId}.` });

    } catch (error) {
        console.error(`Error in delivery assignment for order ${orderId}:`, error.message);
        res.status(500).send({ message: 'Internal Server Error' });
    }
});


/**
 * Updates the order status to DELIVERED. Triggered by Cloud Tasks.
 */
functions.http('markOrderAsDelivered', async (req, res) => {
    const { orderId } = req.body;

    if (!orderId) {
        return res.status(400).send({ message: 'Missing orderId.' });
    }

    try {
        const orderRef = firestore.collection('orders').doc(orderId);
        await orderRef.update({
            status: 'DELIVERED',
            updatedAt: new Date().toISOString()
        });
        
        console.log(`Order ${orderId} marked as DELIVERED.`);
        res.status(200).send({ message: `Order ${orderId} delivered.` });

    } catch (error) {
        console.error(`Error marking order ${orderId} as delivered:`, error.message);
        res.status(500).send({ message: 'Internal Server Error' });
    }
});
