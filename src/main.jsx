// --
// main.jsx - the ENTRY POINT of the whole React app.
//
// This is the very first JavaScript file the browser runs (Vite points its
// <script type="module"> in index.html straight at this file). Its only job is
// to take our top-level <App /> component and "mount" it into the real DOM.
// --

// `import` is ES-module syntax. React itself is the library that lets us write
// components; `react-dom/client` is the piece that knows how to render those
// components into an actual web page (the DOM). They're split into two packages
// because React can also render to other targets (native mobile, etc.) - the
// "dom" package is the web-specific renderer.
import React from 'react'
import ReactDOM from 'react-dom/client'

// Import our own top-level component. The `.jsx` extension signals this file
// contains JSX (HTML-like syntax inside JavaScript).
import App from './App.jsx'

// Importing a CSS file for its side effect: Vite sees this and injects the
// stylesheet into the page. There's no JS value to assign, so there's no
// `from`/name here - the import exists purely so the styles get bundled/loaded.
import './styles/globals.css'

// WHAT: Find the <div id="root"> in index.html, create a React "root" attached
//       to it, and render our app into it.
// HOW:  createRoot() is React 18's API for the concurrent renderer. `.render()`
//       tells React: "make the real DOM match this component tree."
// WHY:  Everything visual in the app lives inside <App />, so mounting App once
//       here bootstraps the entire UI.
// RESULT: The page's empty #root div fills with the fully-rendered site.
ReactDOM.createRoot(document.getElementById('root')).render(
  // <React.StrictMode> is a development-only wrapper. It doesn't render any
  // visible markup - instead it deliberately double-invokes certain functions
  // (like effects and render bodies) in dev to help surface bugs (e.g. missing
  // cleanup, impure renders). In production builds it's a no-op. If you ever see
  // an effect run twice in dev, this is why - it's intentional.
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
