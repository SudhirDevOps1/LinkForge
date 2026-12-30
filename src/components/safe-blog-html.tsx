// =============================================================================
// 🛡️ SafeBlogHtml — renders creator blog HTML without `dangerouslySetInnerHTML`
// -----------------------------------------------------------------------------
// The input is first passed through the strict allowlist sanitizer
// (`sanitizeBlogHtml`), then parsed into React elements. React escapes all text
// nodes by construction, so even malformed input can never execute markup.
// =============================================================================
import { createElement, type ReactNode } from "react";
import { decodeHtmlEntities } from "@/lib/html-text";
import { sanitizeBlogHtml } from "@/lib/html-sanitize";
import { safeHttpUrl } from "@/lib/url";

interface Frame {
  /** Element tag to render, or null when the frame is unwrapped (children only). */
  tag: string | null;
  /** Original sanitized tag name, used to match closing tags. */
  openTag: string;
  props: Record<string, unknown>;
  children: ReactNode[];
}

const VOID_TAGS = new Set(["br", "hr", "img"]);
const TAG_RE = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^<>]*)>/g;
const ATTR_RE = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)="([^"]*)"/g;

const TAG_CLASSES: Record<string, string> = {
  h1: "mt-6 mb-2 text-xl font-black text-white",
  h2: "mt-5 mb-2 text-lg font-bold text-white",
  h3: "mt-4 mb-2 text-base font-bold text-white",
  h4: "mt-4 mb-2 text-sm font-bold text-white",
  h5: "mt-3 mb-1 text-sm font-semibold text-white",
  h6: "mt-3 mb-1 text-xs font-semibold text-zinc-200",
  p: "my-3 leading-relaxed text-zinc-300",
  blockquote: "my-3 border-l-4 border-violet-500 pl-4 italic text-zinc-400",
  pre: "my-3 overflow-x-auto rounded-xl border border-white/10 bg-black/60 p-4 font-mono text-xs leading-relaxed text-emerald-300",
  code: "rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-violet-300",
  ul: "my-3 list-disc space-y-1 pl-5 text-zinc-300",
  ol: "my-3 list-decimal space-y-1 pl-5 text-zinc-300",
  li: "ml-1",
  table: "my-4 w-full border-collapse text-sm",
  th: "border border-white/10 bg-white/5 px-3 py-2 text-left font-semibold",
  td: "border border-white/10 px-3 py-2",
  hr: "my-6 border-white/10",
  a: "text-violet-400 underline underline-offset-2 hover:text-violet-300",
  img: "my-3 max-w-full rounded-xl",
  strong: "font-bold text-white",
  em: "italic text-zinc-300",
  mark: "rounded bg-violet-500/20 px-1 text-violet-200",
};

function parseAttrs(attrText: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  ATTR_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ATTR_RE.exec(attrText)) !== null) {
    attrs[match[1].toLowerCase()] = decodeHtmlEntities(match[2]);
  }
  return attrs;
}

function buildProps(tag: string, attrs: Record<string, string>): Record<string, unknown> | null {
  const className = TAG_CLASSES[tag];
  if (tag === "a") {
    const href = attrs.href ?? "";
    const isRelative = href.startsWith("#") || (href.startsWith("/") && !href.startsWith("//"));
    const isHttp = !isRelative && safeHttpUrl(href) !== null;
    if (!isRelative && !isHttp) return null;
    return {
      href,
      target: "_blank",
      rel: "noopener noreferrer nofollow",
      className,
      ...(attrs.title ? { title: attrs.title } : {}),
    };
  }
  if (tag === "img") {
    const src = attrs.src ?? "";
    const isRelative = src.startsWith("/") && !src.startsWith("//");
    if (!isRelative && safeHttpUrl(src) === null) return null;
    const props: Record<string, unknown> = {
      src,
      alt: attrs.alt ?? "",
      loading: "lazy",
      className,
    };
    if (attrs.title) props.title = attrs.title;
    if (/^\d{1,4}$/.test(attrs.width ?? "")) props.width = attrs.width;
    if (/^\d{1,4}$/.test(attrs.height ?? "")) props.height = attrs.height;
    return props;
  }
  if (tag === "th" || tag === "td") {
    const props: Record<string, unknown> = {};
    if (className) props.className = className;
    if (/^\d{1,2}$/.test(attrs.colspan ?? "")) props.colSpan = Number(attrs.colspan);
    if (/^\d{1,2}$/.test(attrs.rowspan ?? "")) props.rowSpan = Number(attrs.rowspan);
    return props;
  }
  if (tag === "code" && /^language-[a-z0-9-]{1,30}$/i.test(attrs.class ?? "")) {
    return { className: `${className} ${attrs.class.toLowerCase()}` };
  }
  return className ? { className } : {};
}

/** Render sanitized blog HTML as React elements (no DOM HTML sinks). */
export function SafeBlogHtml({ html, className }: { html: string; className?: string }) {
  const source = sanitizeBlogHtml(html);
  const root: Frame = { tag: null, openTag: "#root", props: {}, children: [] };
  const stack: Frame[] = [root];
  let keyCounter = 0;

  const pushText = (text: string) => {
    if (!text) return;
    stack[stack.length - 1].children.push(decodeHtmlEntities(text));
  };

  const materialize = (frame: Frame) => {
    if (frame.tag === null) return frame.children;
    return createElement(frame.tag, { key: keyCounter++, ...frame.props }, ...frame.children);
  };

  const closeTop = (tag: string) => {
    for (let i = stack.length - 1; i > 0; i--) {
      if (stack[i].openTag === tag) {
        while (stack.length > i) {
          const frame = stack.pop() as Frame;
          const rendered = materialize(frame);
          const parent = stack[stack.length - 1];
          if (Array.isArray(rendered)) parent.children.push(...rendered);
          else parent.children.push(rendered);
        }
        return;
      }
    }
  };

  let lastIndex = 0;
  TAG_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TAG_RE.exec(source)) !== null) {
    pushText(source.slice(lastIndex, match.index));
    lastIndex = TAG_RE.lastIndex;

    const isClosing = match[1] === "/";
    const tag = match[2].toLowerCase();
    const attrText = match[3] ?? "";
    const selfClosing = attrText.trim().endsWith("/") || VOID_TAGS.has(tag);

    if (isClosing) {
      closeTop(tag);
      continue;
    }

    if (tag === "br" || tag === "hr") {
      const props = buildProps(tag, parseAttrs(attrText)) ?? {};
      stack[stack.length - 1].children.push(
        createElement(tag, { key: keyCounter++, ...props }),
      );
      continue;
    }

    const props = buildProps(tag, parseAttrs(attrText));
    if (tag === "img") {
      if (props) {
        stack[stack.length - 1].children.push(
          createElement("img", { key: keyCounter++, ...props }),
        );
      }
      continue;
    }

    // Disallowed element (e.g. `<a>` without a safe href): keep its text inline.
    stack.push({
      tag: props === null ? null : tag,
      openTag: tag,
      props: props ?? {},
      children: [],
    });
    if (selfClosing) {
      const frame = stack.pop() as Frame;
      const rendered = materialize(frame);
      const parent = stack[stack.length - 1];
      if (Array.isArray(rendered)) parent.children.push(...rendered);
      else parent.children.push(rendered);
    }
  }

  pushText(source.slice(lastIndex));
  while (stack.length > 1) {
    const frame = stack.pop() as Frame;
    const rendered = materialize(frame);
    const parent = stack[stack.length - 1];
    if (Array.isArray(rendered)) parent.children.push(...rendered);
    else parent.children.push(rendered);
  }

  return createElement("div", { className }, ...root.children);
}

export default SafeBlogHtml;
