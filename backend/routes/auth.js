import express from "express";
import User from "../models/User.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const router = express.Router();

// ===== SIGNUP =====
router.post("/signup", async (req, res) => {
  try {
    const { name, email, mobile, password, answer1, answer2 } = req.body; 

    // check existing
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: "User already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ 
        name, 
        email, 
        mobile, 
        password: hashedPassword, 
        securityQuestion1: "What was the name of your first school?", 
        answer1, 
        securityQuestion2: "What city were you born in?", 
        answer2 
    });
    await user.save();

    res.status(201).json({ message: "Signup successful! You can now log in." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error during signup" });
  }
});

// ===== LOGIN =====
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: "User not found" });

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) return res.status(400).json({ message: "Invalid password" });

    // Remove sensitive data before sending user object back
    const { password: _, securityQuestion1: __, answer1: ___, securityQuestion2: ____, answer2: _____, ...userData } = user._doc;
    
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "1d" });
    res.json({ token, user: userData });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error during login" });
  }
});

// ===== FORGOT PASSWORD (RESET) =====
router.post("/forgotPassword", async (req, res) => {
    try {
        const { email, answer1, answer2, newPassword } = req.body;

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        // Check if security answers match (case-insensitive)
        const isAnswer1Match = user.answer1.toLowerCase() === answer1.toLowerCase();
        const isAnswer2Match = user.answer2.toLowerCase() === answer2.toLowerCase();

        if (!isAnswer1Match || !isAnswer2Match) {
            return res.status(400).json({ message: "Security answers are incorrect." });
        }

        // Hash the new password and save it
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        user.password = hashedPassword;
        await user.save();

        res.json({ message: "Password reset successfully. You can now log in." });

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error during password reset." });
    }
});

export default router;