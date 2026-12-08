# torpor/view

Torpor's view library, for writing and mounting components.

## Installation

You almost certainly want to use [torpor/build](../build), Torpor's
full-stack framework, to build a site with Torpor:

```bash
npm init @torpor/build@latest my-project
cd my-project
npm install
npm run dev
```

Otherwise, you can add Torpor's view layer directly to your project:

```bash
npm install @torpor/view
```

## Features

- Components are functions
  - In a file with the `.torp` extension
  - HTML markup in a `@render` section
  - `<head>` content in a `@head` section
  - CSS in a `@style` section, scoped to the component
  - Render errors caught for the whole component in an `@error` section
  - Child components as other functions in the same file, or imported
- Logic in markup
  - `@if` / `else if` / `else`
  - `@for` loops, keyed with `@key`
  - `@switch` with `case` and `default`
  - `@await` boundaries (with a `with` branch while loading) for `$async`
    getters
  - `@try` / `catch` error boundaries
  - And
    - `@replace` to re-render a section when a value changes
    - `@const` to declare a const variable in markup
    - `@function` or `@async function` to declare a function in markup
    - `@html` to render HTML from a string
    - `@console` for logging and `@debugger` for debugging
- Fine-grained reactivity, in components or any JavaScript file
  - `$watch` to create a proxy whose changes update the UI, with getters for
    computed values (Dates, Maps, Sets and URLs are reactive too)
  - `$run` to create an effect that re-runs when its dependencies change
  - `$cache` to cache an expensive getter's value
  - `$async` for async getters, with `$pending` to see whether one is loading
    and `$refresh` to load it again
  - `$stream` to feed external events (server-sent events, WebSockets, DOM
    events) into state, with `fromServer`, `fromWebSocket` and `fromElement`
  - `$onmount` to run a function once a component has been mounted
  - And
    - `$peek` to read values without depending on them
    - `$batch` to delay effects and run them all at once
    - `$bind` to make props bindable, and `$rest` for the props not named
    - `$id` for ids that match between the server and the client
    - `$unwrap` to get the object behind a proxy, and `$raw` to keep an
      object out of reactivity
- Attributes and bindings
  - Spread attributes, class and style objects, and event handlers
  - Two-way binding with `&value`, `&checked`, `&group` and others, or
    `&{$state.value}` when the names match
  - Two-way binding of component props, like `<Child &name={$state.name} />`
  - Element references with `&ref={...}`
  - `onmount={(el) => ...}` to run code when an element is added to the DOM
  - In and out transitions with the Web Animations API (`transition`,
    `transition-in` and `transition-out`), and `transition-move` to animate
    keyed list items to their new places
- Components
  - `$props`, `$context` for values shared with child components, and slots
    (with fills and slot props)
  - `self` for recursive components
  - Special elements: `<@component self={...}>` for a dynamic component,
    `<@element self={...}>` for a dynamic element and `<@portal to={...}>` to
    render somewhere else in the document
- Server rendering, with `hydrate` to take over on the client

See the [documentation](https://torpor.dev/docs) for details, and
[TORPOR_AGENTS.md](../../TORPOR_AGENTS.md) for a complete reference.

## A component

```torp
/**
 * Components are functions that are declared in a `.torp` file
 */
export default function Component($props: { name: string }) {
    // Use the $watch function to declare reactive state
    let $state = $watch({
        count: 0,
        guessVersion: 0,
        get isEven() {
            return this.count % 2 === 0
        },
        tasks: [],
        // An async getter: $async tracks the promise and suspends reads until
        // it resolves. Reading guessVersion makes it re-fetch on "Guess again".
        get guesser() {
            return $async(() => guessNumber($state.guessVersion === 0 ? 1000 : 500))
        }
    })

    // Use the $run function to declare an effect that runs whenever its dependent state changes
    $run(() => {
        if ($state.count === 15) {
            alert("Whoa there")
        }
    })

    // This is an async function
    async function guessNumber(ms) {
        ...
    }

    @render {
        <div style="margin: auto">
            <h1>Demo</h1>

            <h2>Basic reactivity</h2>
            <p>Put reactive statements in braces, like &lbrace;$state.count&rbrace;.</p>
            <div class="demo">
                <p>
                    The count is {$state.count}.
                </p>
                <button onclick={() => $state.count += 1}>Increment</button>
            </div>

            <h2>If statements</h2>
            <p>Use the @if statement to show and hide branches, such as when $state.isEven changes.</p>
            <div class="demo">
                @if ($state.isEven) {
                    <p>The count is even.</p>
                } else {
                    <p>The count is odd.</p>
                }
            </div>

            <h2>For loops</h2>
            <p>For loops can be used to display and update a list when it changes.</p>
            <div class="demo">
                <button onclick={addTask}>Add a task</button>
                <ul>
                    @for (let task of $state.tasks) {
                        @key = task.id
                        <TaskItem {task} />
                    }
                </ul>
                @function addTask() {
                    if ($state.tasks.length < 3) {
                        $state.tasks.push({
                            id: $state.tasks.length ,
                            text: todo[$state.tasks.length ],
                            done: false
                        })
                    }
                }
                <p>{$state.tasks.length} tasks, {$state.tasks.filter((t) => t.done).length} done</p>
            </div>

            <h2>Switch statements</h2>
            <p>Switches can also be used (albeit with no break statements and no fallthrough).</p>
            <div class="demo">
                @switch ($state.count) {
                    case 0: {
                        <p>Nothing yet...</p>
                    }
                    case 1: {
                        <p>The count is one.</p>
                    }
                    default: {
                        <p>The count is more than one.</p>
                    }
                }
            </div>

            <h2>Await statements</h2>
            <p>Read $async getters inside @await blocks; use @try/@catch for errors.</p>
            <div class="demo">
                <p>Think of a number between 1 and 10...</p>
                @try {
                    @await {
                        <p>Is it {$state.guesser}?</p>
                    } with {
                        <p>Hmm...</p>
                    }
                } catch (ex) {
                    <p class="error">Something went wrong: {ex}!</p>
                }
                <button onclick={() => $state.guessVersion++}>
                    Guess again
                </button>
            </div>

            <h2>Two way binding</h2>
            <p>Two way binding can be accomplished with &value (or &checked etc).</p>
            <div class="demo">
                <p>
                    Count: <input type="number" &value={$state.count} />
                </p>
            </div>

            <h2>Functions</h2>
            <p>You can declare functions in markup with @function.</p>
            <div class="demo">
                <button onclick={resetCount}>Reset the count</button>
                @function resetCount() {
                    $state.count = 0
                }
            </div>

            @// Const variables and console logging in markup
            @const z = 15
            @console.log(`const z is ${z}`)

            @// Trigger the debugger in markup -- let's not do this now!
            @// debugger

            <h2>Child components</h2>
            <p>
                Child components can be declared in separate files and imported, or they can be
                declared as a function in the current file (like TaskItem, below).
            </p>
        </div>
    }

    @style {
        .demo {
            border: 1px dashed gray;
            border-radius: 5px;
            padding: 20px;
        }

        .error {
            color: red;
        }
    }
}

function TaskItem($props: { task: { text: string; done: boolean } }) {
    @render {
        <li class={{ done: $props.task.done }}>
            <input type="checkbox" &checked={$props.task.done} />
            {$props.task.text}
        </li>
    }

    @style {
        li {
            list-style-type: none;
        }
        .done {
            text-decoration: line-through;
        }
    }
}

```

## Mounting

```ts
import { mount } from "@torpor/view";
import Main from "./Main.torp";

const root = document.getElementById("root")!;
mount(root, Main);
```

`mount` also takes optional props, slots and a root context:

```ts
mount(root, Main, { name: "World" });
```

Components are compiled by [@torpor/unplugin](../unplugin), for the client or
for the server. A server component renders to HTML (`{ body, head }`), and
`hydrate` takes over that HTML on the client, with the same arguments as
`mount`. `unmount` removes a mounted component and its effects.

## Lazy components

`lazy` makes a component that loads its code the first time it renders, so the
code is split into a chunk of its own:

```ts
import { lazy } from "@torpor/view";
const Chart = lazy(() => import("./Chart.torp"));
```

While it loads, it suspends the `@await` around it, which shows its `with`
branch. `Chart.preload()` starts loading early, and a failed load is thrown to
the `@try` around it.

## Custom elements

`defineCustomElement` registers a component as a custom element, so that pages which
don't use Torpor can use it with a plain tag:

```ts
import { defineCustomElement } from "@torpor/view";
import Counter from "./Counter.torp";

defineCustomElement("my-counter", Counter, {
	props: { label: String, maxCount: Number },
	events: ["change"],
});
```

```html
<my-counter label="Clicks" max-count="10">Click to count</my-counter>
```

Props come from attributes (in kebab-case) or properties, each event name gives
the component an `on<name>` prop that dispatches a `CustomEvent`, and children
fill the slots (by their `slot` attribute). It renders into the element itself
unless `shadow` is set, in which case pass its CSS with `styles`.
