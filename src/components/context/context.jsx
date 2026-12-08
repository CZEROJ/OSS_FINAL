import { Context } from "./TodoContext";
import { useStoredState } from "../useStoredState";
import { reduceTodos } from "../../data/todoReducer";
import { useLayoutEffect, useMemo, useRef } from "react";
import { syncDeadlineWeek } from "../../data/assignmentDeadlines";

export function ContextProvider({ children }) {
  const [storedTodos, setTodos] = useStoredState("planner-todos", []);
  const todos = useMemo(() => storedTodos.filter(todo => !todo.assignment), [storedTodos]);
  const [assignments,setAssignments] = useStoredState("planner-lms-deadlines", storedTodos.flatMap(todo => todo.assignment ? [todo.assignment] : []));
  const [blocks, setBlocks] = useStoredState("planner-day-blocks", []);
  const currentTodos = useRef(todos);
  const currentBlocks = useRef(blocks);
  useLayoutEffect(() => { currentBlocks.current = blocks; }, [blocks]);
  useLayoutEffect(() => { currentTodos.current = todos; }, [todos]);

  function commitTodos(expected, next, deletions = [], plan) {
    if (currentTodos.current !== expected || (plan && currentBlocks.current !== plan.expected)) return false;
    currentTodos.current = next;
    setTodos(previous => [...next, ...previous.filter(todo => todo.assignment)]);
    if (deletions.length || plan) {
      setBlocks(previous => (plan?.next ?? previous).filter(block => !deletions.some(({ id, day }) =>
        String(block.task) === String(id) && (!day || day === block.day))));
    }
    return true;
  }

  function dispatch(action) {
    const previous = currentTodos.current;
    const removed = action.type === "DELETE" ? [{ id: action.payload, day: action.day }] : [];
    commitTodos(previous, reduceTodos(previous, action), removed);
  }

  function syncDeadlines(dates, items) {
    setAssignments(previous => syncDeadlineWeek(previous, dates, items));
  }
  return <Context.Provider value={{ todos, dispatch, blocks, setBlocks, commitTodos, assignments, syncDeadlines }}>{children}</Context.Provider>;
}
