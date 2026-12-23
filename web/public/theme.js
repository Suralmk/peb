// Runs before the page shows, so it never flashes the wrong colours: the visitor's choice, or
// what their computer uses. (A file, not inline, because of the content security policy.)
(function () {
  var theme;
  try {
    theme = localStorage.getItem("theme");
  } catch {
    // Storage can be blocked; the computer's setting still works.
  }
  if (theme !== "light" && theme !== "dark") {
    theme = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  document.documentElement.dataset.theme = theme;
})();
