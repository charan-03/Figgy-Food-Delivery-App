const express = require('express');
const { Firestore } = require('@google-cloud/firestore');
const { PubSub } = require('@google-cloud/pubsub');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(express.json());

const firestore = new Firestore();
const pubsub = new PubSub();

const TOPIC_NAME = 'order-events';

// Place a new order
app.post('/orders', async (req, res) => {
    try {
        const { userId, restaurantId, items, total } = req.body;

        if (!userId || !restaurantId || !items || !total) {
            return res.status(400).send({ message: 'Missing required order fields.' });
        }

        const orderId = uuidv4();
        const order = {
            orderId,
            userId,
            restaurantId,
            items,
            total,
            status: 'PENDING',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        // Save to Firestore
        await firestore.collection('orders').doc(orderId).set(order);

        // Publish event to Pub/Sub
        const event = {
            eventType: 'ORDER_CREATED',
            data: {
                orderId,
                userId,
                restaurantId,
            },
        };
        await pubsub.topic(TOPIC_NAME).publishMessage({ json: event });

        res.status(202).send({
            message: 'Order received and is being processed.',
            orderId: orderId,
        });
    } catch (error) {
        console.error('Error placing order:', error);
        res.status(500).send({ message: 'Internal Server Error' });
    }
});

// Get order status
app.get('/orders/:orderId', async (req, res) => {
    try {
        const orderId = req.params.orderId;
        const orderDoc = await firestore.collection('orders').doc(orderId).get();

        if (!orderDoc.exists) {
            return res.status(404).send({ message: 'Order not found.' });
        }

        res.status(200).send(orderDoc.data());
    } catch (error) {
        console.error('Error getting order status:', error);
        res.status(500).send({ message: 'Internal Server Error' });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
    console.log(`User service listening on port ${PORT}`);
});
