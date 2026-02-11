// backend/routes/settings.js
import express from "express";
import User from "../models/User.js";
import bcrypt from "bcryptjs";
import verifyToken from "../middleware/auth.js"; // FIX: Correct default import

const router = express.Router();

// Update Profile (Protected)
router.put("/updateProfile/:id", verifyToken, async (req, res) => {
  // FIX: Added security check
  if (req.userId !== req.params.id) {
       return res.status(403).json({ message: "Forbidden: Unauthorized to update this profile." }); 
  }
    
  try {
    const { name, email, mobile } = req.body;
    
    // Check if new email already exists for another user
    const existing = await User.findOne({ email });
    if (existing && existing._id.toString() !== req.params.id) {
        return res.status(400).json({ message: "Email already in use by another account." });
    }
    
    const updatedUser = await User.findByIdAndUpdate(
      req.params.id, 
      { name, email, mobile },
      { new: true, select: '-password -securityQuestion1 -answer1 -securityQuestion2 -answer2' } 
    );
    
    if (!updatedUser) {
        return res.status(404).json({ message: "User not found" });
    }
    
    res.json({ message: "Profile updated successfully", user: updatedUser });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error updating profile", error: err.message });
  }
});

// NEW Route to Update Monthly Income (Protected)
router.put("/updateIncome/:id", verifyToken, async (req, res) => {
    if (req.userId !== req.params.id) {
         return res.status(403).json({ message: "Forbidden: Unauthorized to update this income." }); 
    }
    
    try {
        const { monthlyIncome } = req.body;
        
        const updatedUser = await User.findByIdAndUpdate(
            req.params.id, 
            { monthlyIncome },
            { new: true, select: '-password -securityQuestion1 -answer1 -securityQuestion2 -answer2' } 
        );
        
        if (!updatedUser) {
            return res.status(404).json({ message: "User not found" });
        }
        
        res.json({ message: "Monthly income updated successfully", user: updatedUser });

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error updating income", error: err.message });
    }
});


// Change Password (Protected)
router.post("/changePassword/:id", verifyToken, async (req, res) => {
  if (req.userId !== req.params.id) {
       return res.status(403).json({ message: "Forbidden: Unauthorized to change this password." }); 
  }
    
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.params.id);

    if (!user) return res.status(404).json({ message: "User not found" });

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) return res.status(400).json({ message: "Invalid current password" });
    
    if (currentPassword === newPassword) return res.status(400).json({ message: "New password must be different from current password" });

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();

    res.json({ message: "Password changed successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error changing password", error: err.message });
  }
});

export default router;