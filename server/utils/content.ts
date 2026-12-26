import { createContent, type Source } from "comark-content";
import aboutMd from "text:../../content/about.md";
import privacyMd from "text:../../content/privacy.md";
import termsMd from "text:../../content/terms.md";

const contentFiles = new Map<string, string>([
  ["about.md", aboutMd],
  ["privacy.md", privacyMd],
  ["terms.md", termsMd],
]);

const bundledContentSource: Source = {
  keys: () => Array.from(contentFiles.keys()),
  getItem: (key) => contentFiles.get(key) ?? (null as unknown as string),
  getItemRaw: (key) => {
    const value = contentFiles.get(key);
    return value !== undefined ? new TextEncoder().encode(value) : null;
  },
};

export const content = createContent({
  source: bundledContentSource,
});
