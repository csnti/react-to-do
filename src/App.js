import React, { useEffect, useRef, useState } from "react";
import Form from "./components/Form";
import FilterButton from "./components/FilterButton";
import Todo from "./components/Todo";
import ThemeSlider from "./components/ThemeSlider";
import CsntiLink from "./components/CsntiLink";
import useCornerRails from "./useCornerRails";
import { nanoid } from "nanoid";

const FILTER_MAP = {
  All: () => true,
  Active: task => !task.completed,
  Completed: task => task.completed
};
const FILTER_NAMES = Object.keys(FILTER_MAP);

/* The heading is the user's own: the pencil opens it for editing, the two
   little rectangles under the pencil walk back and forth through the names it
   has had. The name is kept in the same storage the palette uses, so a renamed
   list still has its name on the next visit. */
const TITLE_KEY = "csnti-title";
const DEFAULT_TITLE = "To-Do";
function readTitle() {
  try {
    const saved = localStorage.getItem(TITLE_KEY);
    /* a saved empty name is a real choice: it leaves the heading blank. Only a
       missing key falls back to the default. */
    return saved === null ? DEFAULT_TITLE : saved;
  } catch (e) {
    return DEFAULT_TITLE;
  }
}


function App(props) {
  const themeRef = useRef(null);
  useCornerRails(themeRef);

  const [tasks, setTasks] = useState(props.tasks);
  const [filter, setFilter] = useState('All');
  /* the card's title can be folded away to give the list more room; the control
     is the little chevron on the top edge of the card. It starts folded, so a
     visit begins with the list right under the edge; clicking the chevron
     unfolds the heading and its pencil. */
  const [titleOpen, setTitleOpen] = useState(false);

  /* the title's history, oldest first, with a cursor so the same list can be
     walked in both directions: undo steps back, redo steps forward, and a new
     edit after an undo drops the redo branch */
  const [titleHistory, setTitleHistory] = useState(() => [readTitle()]);
  const [titleIndex, setTitleIndex] = useState(0);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  /* clicking the heading tucks the pencil and the two history rectangles away,
     so the title can read as a plain title; clicking it again brings them back.
     An empty title has nothing to click, so its buttons are always shown. */
  const [toolsVisible, setToolsVisible] = useState(true);
  const title = titleHistory[titleIndex];
  const showTools = toolsVisible || editingTitle || title.trim() === "";
  const canUndo = titleIndex > 0;
  const canRedo = titleIndex < titleHistory.length - 1;

  /* The fold animates the heading row's own height in pixels. It used to be a
     grid row taken from 1fr to 0fr, which is elegant but only interpolates
     where the engine animates fr tracks: Firefox resolves both ends at once, so
     the row shut while the text still faded and everything under it jumped
     instead of sliding up. A measured height animates in every engine, and the
     observer keeps the number right when the heading wraps or the editor opens.
     The clip's min-height keeps the measurement steady while the row is shut. */
  const titleClipRef = useRef(null);
  const [titleHeight, setTitleHeight] = useState(null);

  useEffect(() => {
    const el = titleClipRef.current;
    if (!el) return undefined;
    const measure = () => setTitleHeight(el.getBoundingClientRect().height);
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(TITLE_KEY, title);
    } catch (e) {}
  }, [title]);

  function commitTitle(raw) {
    /* empty is allowed: it blanks the heading, which is why the buttons have to
       stay available in that state */
    const next = raw.trim().slice(0, 60);
    if (next === title) return;
    const nextHistory = [...titleHistory.slice(0, titleIndex + 1), next];
    setTitleHistory(nextHistory);
    setTitleIndex(nextHistory.length - 1);
  }

  function startTitleEdit() {
    setTitleDraft(title);
    setEditingTitle(true);
  }

  function saveTitle() {
    commitTitle(titleDraft);
    setEditingTitle(false);
  }

  function cancelTitleEdit() {
    setEditingTitle(false);
  }

  function undoTitle() {
    setTitleDraft("");
    setTitleIndex(index => Math.max(0, index - 1));
  }

  function redoTitle() {
    setTitleDraft("");
    setTitleIndex(index => Math.min(titleHistory.length - 1, index + 1));
  }

  function addTask(name) {
    const newTask = { id: "todo-" + nanoid(), name: name, completed: false };
    setTasks([...tasks, newTask]);
  }

  function editTask(id, newName) {
    const editedTaskList = tasks.map(task => {
      if (id === task.id) {

        return {...task, name: newName}
      } 
      return task;
    });
    setTasks(editedTaskList);
  }

  function toggleTaskCompleted(id) {
    const updatedTasks = tasks.map(task => {
      // if this task has the same ID as the edited task
      if (id === task.id) {
        // use object spread to make a new object
        // whose `completed` prop has been inverted
        return {...task, completed: !task.completed}
      }
      return task;
    });
    setTasks(updatedTasks);
  }
  
  function deleteTask(id) {
    const remainingTasks = tasks.filter(task => id !== task.id);
    setTasks(remainingTasks);
  }
  
  const taskList = tasks
  .filter(FILTER_MAP[filter])
  .map(task => (
    <Todo
      id={task.id}
      name={task.name}
      completed={task.completed}
      key={task.id}
      toggleTaskCompleted={toggleTaskCompleted}
      deleteTask={deleteTask}
      editTask={editTask}
    />
  ));

  const filterList = FILTER_NAMES.map(name => (
    <FilterButton
      key={name}
      name={name}
      isPressed={name === filter}
      setFilter={setFilter}
    />
  ));
 
  /* count what is actually left to do, not what the current filter shows:
     "0 tasks remaining" is the useful answer when looking at Completed */
  const remainingText = tasks.filter((task) => !task.completed).length;
  const tasksNoun = remainingText === 1 ? 'task' : 'tasks';
  const headingText = `${remainingText} ${tasksNoun} remaining`;
  const emptyText =
    tasks.length === 0
      ? "No tasks yet — add one above."
      : filter === 'Active'
      ? "Nothing left to do. Every task is complete."
      : filter === 'Completed'
      ? "No completed tasks yet."
      : "Nothing to show here.";
  
  return (
    <div className="shell">
      <div className="page">
        <ThemeSlider rootRef={themeRef} />
        <div className="todoapp stack-large">
          <div
            className={"card-title" + (titleOpen ? "" : " is-folded")}
            style={titleHeight === null ? undefined : { height: titleOpen ? titleHeight : 0 }}
            aria-hidden={!titleOpen}
          >
            <div className="card-title__clip" ref={titleClipRef}>
              <div
                className={
                  "card-title__line" +
                  (editingTitle ? " is-editing" : title.trim() === "" ? " is-empty" : "")
                }
                id="app-title"
              >
                {editingTitle ? (
                  <input
                    className="title-edit"
                    type="text"
                    value={titleDraft}
                    autoFocus
                    aria-label="Edit the list heading"
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onBlur={saveTitle}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        e.currentTarget.blur();
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        cancelTitleEdit();
                      }
                    }}
                  />
                ) : (
                  <h1>
                    {/* a blank heading has nothing to click and always shows its
                        tools, so it stays plain text. Any other heading is the
                        control: clicking the words tucks the tools away and,
                        once they are gone, brings them back. It is a button so
                        the arrow's fold is not the keyboard's only handle. */}
                    {title.trim() === "" ? (
                      title
                    ) : (
                      <button
                        type="button"
                        className="card-title__toggle"
                        aria-expanded={showTools}
                        tabIndex={titleOpen ? 0 : -1}
                        onClick={() => setToolsVisible(visible => !visible)}
                      >
                        {title}
                      </button>
                    )}
                  </h1>
                )}
                <div className={"title-tools" + (showTools ? "" : " is-collapsed")}>
                  <div className="title-tools__slider" aria-hidden={!showTools}>
                  <button
                    type="button"
                    className="title-tool--edit"
                    title={editingTitle ? "Save the heading" : "Edit the heading"}
                    aria-label={editingTitle ? "Save the list heading" : "Edit the list heading"}
                    tabIndex={titleOpen && showTools ? 0 : -1}
                    onClick={editingTitle ? saveTitle : startTitleEdit}
                  >
                    <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" focusable="false">
                      <path
                        fill="currentColor"
                        d="M3 17.25V21h3.75L17.8 9.94l-3.74-3.75L3 17.25ZM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83Z"
                      />
                    </svg>
                  </button>
                  <div className="title-hist">
                    <button
                      type="button"
                      className="title-chip"
                      disabled={!canUndo || editingTitle}
                      aria-label="Undo heading change"
                      title="Undo"
                      tabIndex={titleOpen && showTools ? 0 : -1}
                      onClick={undoTitle}
                    >
                      <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true" focusable="false">
                        <path d="M5.8 2.6 2.2 6.2l3.6 3.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M2.4 6.2h6.6a4 4 0 0 1 0 8H7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="title-chip"
                      disabled={!canRedo || editingTitle}
                      aria-label="Redo heading change"
                      title="Redo"
                      tabIndex={titleOpen && showTools ? 0 : -1}
                      onClick={redoTitle}
                    >
                      <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true" focusable="false">
                        <path d="M10.2 2.6l3.6 3.6-3.6 3.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M13.6 6.2H7a4 4 0 0 0 0 8h1.9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  </div>
                  {/* the little arrow beside the pencil folds the tools away
                      into the heading, so it travels with them: it sits inside
                      the sliding block and leaves on the same curve. A heading
                      with text in it is the control that brings them back. A
                      blank heading has nothing to slide into and always shows
                      its tools, so no arrow. */}
                  {!editingTitle && title.trim() !== "" && (
                    <button
                      type="button"
                      className="title-tools__fold"
                      title={showTools ? "Hide heading tools" : "Show heading tools"}
                      aria-label={showTools ? "Hide the heading tools" : "Show the heading tools"}
                      aria-expanded={showTools}
                      tabIndex={titleOpen && showTools ? 0 : -1}
                      onClick={() => setToolsVisible(visible => !visible)}
                    >
                      {/* the same chevron as the card's own fold control at the
                          top edge, turned to point into the heading: same 12 x 8
                          drawing, same 1.6 stroke, so the two arrows read as one
                          glyph at rest */}
                      <svg viewBox="0 0 8 12" width="8" height="12" aria-hidden="true" focusable="false">
                        <path d="M6.5 11 1.5 6l5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  )}
                  </div>
                </div>
              </div>
            </div>
          </div>
          <Form addTask={addTask} />
          <div className="filters btn-group stack-exception">
            {filterList }
          </div>
          <h2 id="list-heading">{headingText}</h2>
          <ul
            role="list"
            className="todo-list stack-large stack-exception"
            aria-labelledby="list-heading"
          >
            {taskList}
          </ul>
          {taskList.length === 0 && (
            <p className="empty-state">{emptyText}</p>
          )}
          <button
            type="button"
            className="card-fold"
            aria-expanded={titleOpen}
            aria-controls="app-title"
            aria-label={titleOpen ? "Hide the heading" : "Show the heading"}
            onClick={() => {
              if (editingTitle) saveTitle();
              setTitleOpen(open => !open);
            }}
          >
            <svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true" focusable="false">
              <path
                d="M1 6.5 6 1.5l5 5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
      <CsntiLink />
    </div>
  );
}

export default App;