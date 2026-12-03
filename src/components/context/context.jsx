import { Context } from "./TodoContext";
import { useStoredState } from "../useStoredState";
import { reduceTodos } from "../../data/todoReducer";
import { useRef } from "react";

export function ContextProvider({ children }) {
  const [todos, setTodos] = useStoredState("planner-todos", []);
  const [blocks, setBlocks] = useStoredState("planner-day-blocks", []);
  const currentTodos = useRef(todos);

  function commitTodos(expected, next, deletions = []) {
    if (currentTodos.current !== expected) return false;
    currentTodos.current = next;
    setTodos(next);
    if (deletions.length) {
      setBlocks(previous => previous.filter(block => !deletions.some(({ id, day }) =>
        String(block.task) === String(id) && (!day || day === block.day))));
    }
    return true;
  }

  function dispatch(action) {
    const previous = currentTodos.current;
    const removed = action.type === "DELETE" ? [{ id: action.payload, day: action.day }] : [];
    commitTodos(previous, reduceTodos(previous, action), removed);
  }

  return <Context.Provider value={{ todos, dispatch, blocks, setBlocks, commitTodos }}>{children}</Context.Provider>;
}
