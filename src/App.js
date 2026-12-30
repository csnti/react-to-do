import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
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
   has had. The name lives only in this tab's session: nothing is written to
   storage, so a refresh starts again from the default heading rather than
   restoring a half-finished rename. Undo and redo still walk the history for
   as long as the page is open. */
const DEFAULT_TITLE = "To-Do";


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
  /* true for the 2.36s the lid takes to slide shut or open. The heading's hover
     light is off for that whole time: while the words are travelling they pass
     under the pointer, and lighting up mid-slide reads as a flicker rather than
     as feedback. The length matches the height and transform transitions the
     slide is made of. */
  const [titleSliding, setTitleSliding] = useState(false);
  const slideTimerRef = useRef(null);
  useEffect(() => () => clearTimeout(slideTimerRef.current), []);

  function toggleTitleOpen() {
    if (editingTitle) saveTitle();
    setTitleOpen(open => !open);
    setTitleSliding(true);
    clearTimeout(slideTimerRef.current);
    slideTimerRef.current = setTimeout(() => setTitleSliding(false), 2360);
  }

  /* the title's history, oldest first, with a cursor so the same list can be
     walked in both directions: undo steps back, redo steps forward, and a new
     edit after an undo drops the redo branch */
  const [titleHistory, setTitleHistory] = useState(() => [DEFAULT_TITLE]);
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

  /* THE FIELD LEAVING
     Saving used to swap the field for the heading between two frames. Now the
     tinted box is left behind for a moment and retracts to the words' own width
     while it fades over 2.5s, and the pencil and its chips come back over 3.67s, so
     closing the editor is the opening growth played backwards. The box's start
     geometry is measured from the field as it actually stood, which matters when
     the editor is closed part way through the growth. */
  const [titleGhost, setTitleGhost] = useState(null);
  const [titleReturning, setTitleReturning] = useState(false);

  function leaveTitleField() {
    const field = document.querySelector(".title-edit");
    const clip = titleClipRef.current;
    if (field && clip) {
      const f = field.getBoundingClientRect();
      const c = clip.getBoundingClientRect();
      setTitleGhost({
        x: f.left - c.left,
        y: f.top - c.top,
        w: f.width,
        h: f.height,
        k: null
      });
    }
    setTitleReturning(true);
  }

  /* the words are back on screen in the same render, so their width is read here:
     the box can only retract to a width the heading actually has */
  useLayoutEffect(() => {
    if (!titleGhost || titleGhost.k !== null) return;
    const h1 = document.querySelector("#app-title h1");
    /* the same width the field opened at, so the box retracts into exactly the
       shape the growth started from */
    const to = h1 ? Math.max(64, Math.round(h1.getBoundingClientRect().width + 8) + 4) : 64;
    setTitleGhost(g => (g && g.k === null ? { ...g, k: +(to / g.w).toFixed(4) } : g));
  }, [titleGhost]);

  /* the box is only a picture: it goes when the slower of the two fades is done,
     and the class that sets the tools' 3.67s fade has to stay on the row for
     the whole fade or it would snap to finished the moment it was removed */
  useEffect(() => {
    if (!titleReturning) return undefined;
    const timer = setTimeout(() => {
      setTitleReturning(false);
      setTitleGhost(null);
    }, 3670);
    return () => clearTimeout(timer);
  }, [titleReturning]);

  /* A HEADING THAT WRAPS IS WIDER ON ONE LINE THAN THE ROW.
     The field is a single line, so such a title cannot fit it however wide the
     box opens; the input answers by scrolling to the caret, and as the box grew
     that scroll unrolled (158px to 72px on a phone), dragging the words
     leftwards under the caret. Where the text does not fit, the field opens at
     the row's own width instead: the box then has no size left to animate and
     the text stays where the browser put it. This is checked once, when the
     field opens - not on every keystroke, or a long word typed mid-growth would
     slam the box to full width. */
  const titleFitRef = useRef(false);

  useLayoutEffect(() => {
    if (!editingTitle || titleFitRef.current) return;
    titleFitRef.current = true;
    const input = document.querySelector(".title-edit");
    const clip = titleClipRef.current;
    if (!input || !clip) return;
    if (input.scrollWidth > input.clientWidth + 1) {
      const row = Math.round(clip.getBoundingClientRect().width);
      setTitleFrom(prev => (prev === null || Math.round(prev) === row ? prev : row));
    }
  }, [editingTitle]);

  function commitTitle(raw) {
    /* empty is allowed: it blanks the heading, which is why the buttons have to
       stay available in that state */
    const next = raw.trim().slice(0, 60);
    if (next === title) return;
    const nextHistory = [...titleHistory.slice(0, titleIndex + 1), next];
    setTitleHistory(nextHistory);
    setTitleIndex(nextHistory.length - 1);
  }

  /* the editor grows out of the heading rather than snapping to the row: the
     field starts as wide as the words it replaces (never a sliver, so a blank
     heading still opens a usable box) and widens to meet the tools over 3.2s.
     The width is measured here, while the h1 is still on screen. */
  const [titleFrom, setTitleFrom] = useState(null);
  /* where the tools are standing when the pencil is clicked, in px from the
     row's left edge. The field's opening width is a rounded number, so the seat
     derived from it could differ from the tools' real seat by half a pixel and
     they would shuffle sideways on the click frame; measured here, they do not
     move at all while they fade. */
  const [titleSeat, setTitleSeat] = useState(null);

  function startTitleEdit() {
    /* a second click before the last box has finished retracting takes over from
       it rather than drawing on top of it */
    setTitleReturning(false);
    setTitleGhost(null);
    titleFitRef.current = false;
    const h1 = document.querySelector("#app-title h1");
    const words = h1 ? h1.getBoundingClientRect().width : 0;
    /* the box opens a shade wider than the words, never exactly as wide: an
       input whose text is even a fraction wider than its content box scrolls to
       the caret, and that scroll unrolls as the box grows - the words twitched
       1px at the click and back again. 4px of slack (on top of the field's 8px
       of padding) is invisible and the caret always fits. */
    setTitleFrom(Math.max(64, Math.round(words + 8) + 4));
    const row = titleClipRef.current;
    const tools = row ? row.querySelector(".title-tools") : null;
    if (row && tools) {
      const t = tools.getBoundingClientRect();
      const r = row.getBoundingClientRect();
      setTitleSeat(+(t.left - r.left).toFixed(2));
    } else {
      setTitleSeat(null);
    }
    setTitleDraft(title);
    setEditingTitle(true);
  }

  function saveTitle() {
    leaveTitleField();
    commitTitle(titleDraft);
    setEditingTitle(false);
  }

  function cancelTitleEdit() {
    /* Escape puts the old words back, and the box leaves the same way the saved
       ones do: it closes over them instead of vanishing */
    leaveTitleField();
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
            className={"card-title" + (titleOpen ? "" : " is-folded") + (titleSliding ? " is-sliding" : "")}
            style={titleHeight === null ? undefined : { height: titleOpen ? titleHeight : 0 }}
            aria-hidden={!titleOpen}
          >
            <div className="card-title__clip" ref={titleClipRef}>
              {titleGhost ? (
                /* the field's own tint, drawn where the field stood and behind
                   the words, so the heading's text is the only text on screen
                   while it retracts */
                <span
                  className="title-edit-ghost"
                  aria-hidden="true"
                  style={{
                    left: titleGhost.x + "px",
                    top: titleGhost.y + "px",
                    width: titleGhost.w + "px",
                    height: titleGhost.h + "px",
                    "--retract-k": titleGhost.k === null ? 1 : titleGhost.k
                  }}
                />
              ) : null}
              <div
                className={
                  "card-title__line" +
                  (editingTitle ? " is-editing" : "") +
                  /* a blank heading keeps its own state while the field is open:
                     its tools were already sitting at the row's right edge (a
                     blank line has no corner to hang them from), so they have to
                     fade out from there rather than slide to the words' edge */
                  ((editingTitle ? titleDraft : title).trim() === "" ? " is-empty" : "") +
                  (titleReturning ? " is-returning" : "")
                }
                id="app-title"
                style={
                  editingTitle && titleFrom !== null
                    ? {
                        "--edit-from": titleFrom + "px",
                        ...(titleSeat === null ? {} : { "--tools-seat": titleSeat + "px" })
                      }
                    : undefined
                }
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
                        onClick={() => {
                        if (!editingTitle) setToolsVisible(visible => !visible);
                      }}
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
                      /* the fade-out must not change how they look: the block
                         dissolves as one picture, so a chip that was live an
                         instant ago cannot drop to the 45% disabled ink in the
                         click frame and then fade from there. Its history state
                         is frozen for the length of the fade; it is untabbable
                         and its click is a no-op while the words can be typed,
                         so nothing stale can be reached. */
                      disabled={!canUndo}
                      aria-label="Undo heading change"
                      title="Undo"
                      tabIndex={titleOpen && showTools && !editingTitle ? 0 : -1}
                      onClick={() => {
                        if (!editingTitle) undoTitle();
                      }}
                    >
                      <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true" focusable="false">
                        <path d="M5.8 2.6 2.2 6.2l3.6 3.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M2.4 6.2h6.6a4 4 0 0 1 0 8H7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="title-chip"
                      disabled={!canRedo}
                      aria-label="Redo heading change"
                      title="Redo"
                      tabIndex={titleOpen && showTools && !editingTitle ? 0 : -1}
                      onClick={() => {
                        if (!editingTitle) redoTitle();
                      }}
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
                  {title.trim() !== "" && (
                    <button
                      type="button"
                      className="title-tools__fold"
                      title={showTools ? "Hide heading tools" : "Show heading tools"}
                      aria-label={showTools ? "Hide the heading tools" : "Show the heading tools"}
                      aria-expanded={showTools}
                      /* it stays mounted while the editor is open, so the whole
                         block - pencil, chips and this arrow - dissolves as one
                         over the 3.2s fade instead of the arrow blinking out
                         first; unclickable and untabbable there, because the
                         block has no job to do while the words can be typed */
                      tabIndex={titleOpen && showTools && !editingTitle ? 0 : -1}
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
            onClick={toggleTitleOpen}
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