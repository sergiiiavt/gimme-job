/** Renders `backticked` fragments as inline code. */
export function InlineText({ text }: Readonly<{ text: string }>) {
  return (
    <>
      {text.split(/(`[^`]+`)/g).map((part, index) => (
        part.startsWith("`") && part.endsWith("`") && part.length > 1
          ? <code key={index}>{part.slice(1, -1)}</code>
          : part
      ))}
    </>
  );
}
