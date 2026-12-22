declare module 'react-syntax-highlighter/dist/esm/prism-light' {
  import type { ComponentType, CSSProperties, HTMLAttributes } from 'react';

  interface SyntaxHighlighterProps {
    children: string;
    language?: string;
    style?: Record<string, CSSProperties>;
    customStyle?: CSSProperties;
    showLineNumbers?: boolean;
    wrapLines?: boolean;
    lineProps?: (lineNumber: number) => HTMLAttributes<HTMLElement>;
  }

  const PrismLight: ComponentType<SyntaxHighlighterProps> & {
    registerLanguage: (name: string, grammar: object) => void;
  };
  export default PrismLight;
}

declare module 'react-syntax-highlighter/dist/esm/languages/prism/javascript' {
  const javascript: object;
  export default javascript;
}

declare module 'react-syntax-highlighter/dist/esm/styles/prism/atom-dark' {
  import type { CSSProperties } from 'react';

  const atomDark: Record<string, CSSProperties>;
  export default atomDark;
}
