"use client";

import { EMAIL_TEXT_COLOR } from "@/features/email-marketing/email-colors";
import Image from "@tiptap/extension-image";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Code2, Heading1, Heading2, ImagePlus, Italic, Link as LinkIcon, List, ListOrdered, Quote, Redo2, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

// Same editor as Zambiel's campaign form. Output is sanitized on the server when the draft is saved and again on send.
export function RichEmailEditor({ id, value, onChange, disabled }: { id: string; value: string; onChange: (html: string) => void; disabled?: boolean }) {
  const t = useTranslations("EmailMarketing.toolbar");
  const [sourceMode, setSourceMode] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    content: value,
    extensions: [StarterKit.configure({ link: { openOnClick: false } }), Image.configure({ allowBase64: false }), TextStyle, Color],
    onUpdate: ({ editor: current }) => onChange(current.getHTML()),
    editorProps: { attributes: { id, class: "min-h-56 max-w-none p-4 text-sm leading-6 focus:outline-none [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:text-xl [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:border-l-4 [&_blockquote]:pl-4 [&_a]:text-primary [&_a]:underline [&_p]:mb-3" } },
  });

  const button = (label: string, active: boolean, run: () => void, icon: ReactNode) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled || sourceMode}
      onClick={run}
      className="grid size-9 place-items-center border-r text-foreground hover:bg-muted disabled:opacity-50 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
    >
      {icon}
    </button>
  );

  function promptLink() {
    if (!editor) return;
    const href = window.prompt(t("linkPrompt"), editor.getAttributes("link").href ?? "https://");
    if (href === null) return;
    if (!href.trim()) editor.chain().focus().unsetLink().run();
    else editor.chain().focus().extendMarkRange("link").setLink({ href: href.trim() }).run();
  }

  function promptImage() {
    const src = window.prompt(t("imagePrompt"), "https://")?.trim();
    if (!src || !src.startsWith("https://")) return;
    const alt = window.prompt(t("imageAltPrompt"), "") ?? "";
    editor?.chain().focus().setImage({ src, alt: alt.trim() }).run();
  }

  function toggleSource() {
    if (!editor) return;
    if (sourceMode) editor.commands.setContent(value, { emitUpdate: false });
    setSourceMode((current) => !current);
  }

  return (
    <div className="overflow-hidden rounded-md border bg-card focus-within:ring-1 focus-within:ring-primary">
      <div role="toolbar" aria-label={t("label")} className="flex flex-wrap items-center border-b bg-muted">
        {button(t("bold"), editor?.isActive("bold") ?? false, () => editor?.chain().focus().toggleBold().run(), <Bold className="size-4" />)}
        {button(t("italic"), editor?.isActive("italic") ?? false, () => editor?.chain().focus().toggleItalic().run(), <Italic className="size-4" />)}
        {button(t("heading1"), editor?.isActive("heading", { level: 1 }) ?? false, () => editor?.chain().focus().toggleHeading({ level: 1 }).run(), <Heading1 className="size-4" />)}
        {button(t("heading2"), editor?.isActive("heading", { level: 2 }) ?? false, () => editor?.chain().focus().toggleHeading({ level: 2 }).run(), <Heading2 className="size-4" />)}
        {button(t("bulletList"), editor?.isActive("bulletList") ?? false, () => editor?.chain().focus().toggleBulletList().run(), <List className="size-4" />)}
        {button(t("numberedList"), editor?.isActive("orderedList") ?? false, () => editor?.chain().focus().toggleOrderedList().run(), <ListOrdered className="size-4" />)}
        {button(t("quote"), editor?.isActive("blockquote") ?? false, () => editor?.chain().focus().toggleBlockquote().run(), <Quote className="size-4" />)}
        {button(t("link"), editor?.isActive("link") ?? false, promptLink, <LinkIcon className="size-4" />)}
        {button(t("undo"), false, () => editor?.chain().focus().undo().run(), <Undo2 className="size-4" />)}
        {button(t("redo"), false, () => editor?.chain().focus().redo().run(), <Redo2 className="size-4" />)}
        <label className="grid size-9 place-items-center border-r" title={t("color")}>
          <span className="sr-only">{t("color")}</span>
          <input type="color" defaultValue={EMAIL_TEXT_COLOR} disabled={disabled || sourceMode} onChange={(event) => editor?.chain().focus().setColor(event.target.value).run()} className="size-6 cursor-pointer border-0 bg-transparent p-0" />
        </label>
        <label className="border-r px-2">
          <span className="sr-only">{t("insertField")}</span>
          <select
            value=""
            disabled={disabled || sourceMode}
            onChange={(event) => event.target.value && editor?.chain().focus().insertContent(event.target.value).run()}
            className="h-9 bg-transparent text-xs font-semibold focus:outline-none"
          >
            <option value="">{t("insertField")}</option>
            <option value="{{name}}">{t("fieldName")}</option>
            <option value="{{first_name}}">{t("fieldFirstName")}</option>
            <option value="{{email}}">{t("fieldEmail")}</option>
          </select>
        </label>
        {button(t("image"), false, promptImage, <ImagePlus className="size-4" />)}
        <button type="button" aria-pressed={sourceMode} disabled={disabled} onClick={toggleSource} className="ml-auto inline-flex h-9 items-center gap-2 px-3 text-xs font-semibold hover:bg-card aria-pressed:bg-card">
          <Code2 className="size-4" /> HTML
        </button>
      </div>
      {sourceMode ? (
        <textarea aria-label={`${t("label")} HTML`} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} className="min-h-56 w-full resize-y p-4 font-mono text-xs focus:outline-none" />
      ) : (
        <EditorContent editor={editor} />
      )}
    </div>
  );
}
