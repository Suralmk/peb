import "./site.css";
import { StrictMode, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Page, TopBar } from "./chrome";
import { Dock } from "./dock";
import { AWAKE } from "./use-peb";

function NotFound() {
  const hero = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLElement>(null);
  return (
    <>
      <TopBar page="other" />
      <Page>
        <section className="hero">
          <div ref={hero}>
            <h1>I couldn't find that page</h1>
            <p className="lead">It may have moved, or the link has a typo.</p>
            <div className="actions">
              <a className="button button--primary" href="/">
                Go home
              </a>
            </div>
          </div>
        </section>
      </Page>
      <Dock view={AWAKE} hero={hero} ground={ground} />
    </>
  );
}

const root = document.getElementById("root");
if (root === null) throw new Error("Root element missing");
createRoot(root).render(
  <StrictMode>
    <NotFound />
  </StrictMode>,
);
