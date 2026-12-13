import process from "node:process";
import { assignmentsHandler } from "../server/assignments.js";

export default assignmentsHandler(process.env);
