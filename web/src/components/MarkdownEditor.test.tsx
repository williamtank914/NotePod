import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import MarkdownEditor from './MarkdownEditor.js';

describe('MarkdownEditor', () => {
  it('renders initial markdown content in the document', async () => {
    render(<MarkdownEditor content="hello world" onChange={() => {}} />);
    // Tiptap renders the content into the DOM; the text should appear
    expect(await screen.findByText('hello world')).toBeInTheDocument();
  });
});
