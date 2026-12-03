// Each capability is a native Gemini function with its own argument schema.
export const weekTools = {
  move_tasks: {
    op: "move", description: "Reschedule existing tasks across days or change their order. Keeps their IDs, completion, metadata and linked records.",
    required: ["id", "date", "to"], optional: ["beforeId"],
  },
  update_tasks: {
    op: "update", description: "Rename existing tasks or set their completion state. Provide title, done, or both.",
    required: ["id", "date"], optional: ["title", "done"],
  },
  add_tasks: {
    op: "add", description: "Create genuinely new tasks. The result supplies the IDs assigned by the app.",
    required: ["title", "date"], optional: ["done", "beforeId"],
  },
  copy_tasks: {
    op: "copy", description: "Duplicate tasks while keeping the originals. Returns the new task IDs.",
    required: ["id", "date", "to"], optional: ["beforeId"],
  },
  delete_tasks: {
    op: "delete", description: "Remove tasks the user wants deleted. This discards their attached data.",
    required: ["id", "date"], optional: [],
  },
};
