import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  mobile: { type: String, required: true },
  password: { type: String, required: true },
  
  // FIX: Added for Monthly Income persistence
  monthlyIncome: { type: Number, default: 0 }, 

  securityQuestion1: { type: String, required: true },
  answer1: { type: String, required: true },
  securityQuestion2: { type: String, required: true },
  answer2: { type: String, required: true },
});

const User = mongoose.model("User", userSchema);
export default User;