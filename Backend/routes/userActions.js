// backend/routes/userActions.js
import express from 'express';
import User from '../models/User.js';
import Message from '../models/Message.js';
import Channel from '../models/Channel.js'; // If needed for validation, not strictly for populating user's stars
import { verifyToken } from '../middlewares/authMiddleware.js'; // Or your active auth middleware

const router = express.Router();

// Star a message
router.post('/messages/star', verifyToken, async (req, res) => {
    const { messageId, workspaceId, channelId } = req.body;
    const userId = req.user.id;

    console.log(`[API Star Message] Req to star msg ${messageId} in ws ${workspaceId}, ch ${channelId} by user ${userId}`);

    if (!messageId || !workspaceId || !channelId) {
        console.log("[API Star Message] Error: messageId, workspaceId, and channelId are required.");
        return res.status(400).json({ message: "messageId, workspaceId, and channelId are required." });
    }

    try {
        const user = await User.findById(userId);
        if (!user) {
            console.log(`[API Star Message] User not found: ${userId}`);
            return res.status(404).json({ message: "User not found" });
        }
        console.log(`[API Star Message] Found user: ${user.username}`);

        const messageExists = await Message.findById(messageId);
        if (!messageExists) {
            console.log(`[API Star Message] Message to star not found: ${messageId}`);
            return res.status(404).json({ message: "Message to star not found."});
        }
        // Add similar checks for workspaceId and channelId if necessary

        const alreadyStarred = user.starredMessages.some(sm => sm.messageId && sm.messageId.equals(messageId));
        if (alreadyStarred) {
            console.log(`[API Star Message] Message ${messageId} already starred by user ${userId}.`);
            const existing = user.starredMessages.find(sm => sm.messageId && sm.messageId.equals(messageId));
            return res.status(200).json({ message: "Message already starred", starredMessage: existing });
        }

        const newStarredEntry = { 
            messageId: messageExists._id,
            workspaceId, 
            channelId, 
            starredAt: new Date() 
        };
        user.starredMessages.push(newStarredEntry);
        console.log(`[API Star Message] Pushed new star entry. Current starred count: ${user.starredMessages.length}`);
        
        await user.save();
        console.log(`[API Star Message] User ${userId} saved with new starred message.`);
        
        const savedEntry = user.starredMessages.find(sm => sm.messageId && sm.messageId.equals(messageId));
        res.status(201).json({ message: "Message starred successfully", starredMessage: savedEntry || newStarredEntry });

    } catch (error) {
        console.error("[API Star Message] Error during star operation:", error.message, error.stack);
        res.status(500).json({ message: "Server error while starring message." });
    }
});

// Unstar a message
router.delete('/messages/unstar/:messageId', verifyToken, async (req, res) => {
    const { messageId } = req.params;
    const userId = req.user.id;
    console.log(`[API Unstar Message] Req to unstar msg ${messageId} by user ${userId}`);
    try {
        const updateResult = await User.updateOne(
            { _id: userId },
            { $pull: { starredMessages: { messageId: messageId } } }
        );

        if (updateResult.modifiedCount === 0) {
             console.log(`[API Unstar Message] Message ${messageId} not found in user's starred list or already unstarred.`);
             // It's common to return 200 even if not found, for idempotency, or 404.
             // For simplicity here, 200.
        } else {
             console.log(`[API Unstar Message] Message ${messageId} unstarred successfully by user ${userId}.`);
        }
        res.status(200).json({ message: "Message unstarred successfully" });
    } catch (error) {
        console.error("[API Unstar Message] Error unstarring message:", error.message, error.stack);
        res.status(500).json({ message: "Server error" });
    }
});

// Get all starred messages for the user
router.get('/messages/starred', verifyToken, async (req, res) => {
    const userId = req.user.id;
    console.log(`[API Get Starred] Req by user ${userId}`);
    try {
        const user = await User.findById(userId)
            .populate({
                path: 'starredMessages.messageId',
                model: 'Message',
                populate: { path: 'sender', select: 'username _id' }
            })
            .populate({
                path: 'starredMessages.channelId',
                model: 'Channel',
                select: 'name _id workspace' // Also populate workspace ID from channel
            })
            // Optionally populate workspace name directly from starredMessages.workspaceId if you store it directly
            // .populate({
            //     path: 'starredMessages.workspaceId',
            //     model: 'Workspace',
            //     select: 'name _id'
            // });


        if (!user) {
            console.log(`[API Get Starred] User not found: ${userId}`);
            return res.status(404).json({ message: "User not found" });
        }

        const sortedStarred = user.starredMessages.sort((a, b) => new Date(b.starredAt) - new Date(a.starredAt));
        console.log(`[API Get Starred] Found ${sortedStarred.length} starred messages for user ${userId}.`);
        res.status(200).json(sortedStarred);
    } catch (error) {
        console.error("[API Get Starred] Error fetching starred messages:", error.message, error.stack);
        res.status(500).json({ message: "Server error" });
    }
});

export default router;