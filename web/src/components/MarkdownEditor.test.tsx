import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import MarkdownEditor from './MarkdownEditor.js';

describe('MarkdownEditor', () => {
  it('renders initial markdown content in the document', async () => {
    render(<MarkdownEditor content="hello world" onChange={() => {}} />);
    // Tiptap renders the content into the DOM; the text should appear
    expect(await screen.findByText('hello world')).toBeInTheDocument();
  });

  it('renders a markdown link as a clickable anchor opening in a new tab', async () => {
    const url = 'https://bytedance.larkoffice.com/wiki/YVmewqF02iSKzVkPWpNcUzlYntg';
    render(<MarkdownEditor content={`见 [文档](${url})`} onChange={() => {}} />);
    const link = (await screen.findByText('文档')) as HTMLAnchorElement;
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe(url);
    expect(link.getAttribute('target')).toBe('_blank');
  });
});
