import express from "express";
import mongoose from "mongoose";
import Expense from "../models/Expense.js";
import verifyToken from "../middleware/auth.js";

const router = express.Router();

// Add expense
router.post("/add", verifyToken, async (req, res) => {
  const user = req.userId;
  const { category, amount, description, date } = req.body;

  try {
    const newExpense = new Expense({ user, category, amount, description, date });
    await newExpense.save();
    res.status(201).json({ message: "Expense added successfully", expense: newExpense });
  } catch (err) {
    res.status(500).json({ message: "Error adding expense", error: err.message });
  }
});

// Get all expenses
router.get("/:userId", verifyToken, async (req, res) => {
  if (req.userId !== req.params.userId)
    return res.status(403).json({ message: "Forbidden" });

  try {
    const expenses = await Expense.find({ user: req.params.userId }).sort({ date: -1 });
    res.json(expenses);
  } catch (err) {
    res.status(500).json({ message: "Error fetching expenses", error: err.message });
  }
});

// ✅ Pie Chart: Last 30 Days by Category
router.get("/recent/:userId", verifyToken, async (req, res) => {
  if (req.userId !== req.params.userId) return res.status(403).json({ message: "Unauthorized" });

  const data = await Expense.aggregate([
    { $match: { 
      user: new mongoose.Types.ObjectId(req.params.userId),
      date: { $gte: new Date(Date.now() - 30*24*60*60*1000) } 
    }},
    { $group: { _id: "$category", total: { $sum: "$amount" } }}
  ]);

  res.json(data);
});

// ✅ Weekly Spending: Last 7 Days
router.get("/weekly/:userId", verifyToken, async (req, res) => {
  if (req.userId !== req.params.userId) return res.status(403).json({ message: "Unauthorized" });

  const data = await Expense.aggregate([
    { $match: { 
      user: new mongoose.Types.ObjectId(req.params.userId),
      date: { $gte: new Date(Date.now() - 7*24*60*60*1000) } 
    }},
    { $group: { 
      _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" }},
      total: { $sum: "$amount" }
    }},
    { $sort: { _id: 1 }}
  ]);

  res.json(data);
});

export default router;
