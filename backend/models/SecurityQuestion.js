import mongoose from "mongoose";

const securityQuestionSchema = new mongoose.Schema({
  question: { type: String, required: true }
});

const SecurityQuestion = mongoose.model("SecurityQuestion", securityQuestionSchema);
export default SecurityQuestion;