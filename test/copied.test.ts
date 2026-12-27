import { expect, it } from 'vitest'
import { chatAsText } from '../electron/main/chat/copied'

it('copies a chat with what was looked at, what was wrong and a question that failed', () => {
  const text = chatAsText({
    clip: 'DL 2.47',
    version: '1.0.0',
    turns: [
      { question: 'Why did I drop it?', frame: 40, answer: 'You were free on [38].', looked: ['frames 30 to 50', 'Marth frame data'], unchecked: [], wrong: 'I was in lag' },
      { question: 'And then?', answer: 'Dash.', looked: [], unchecked: [12] },
    ],
    failed: { question: 'What now?', text: 'No connection.' },
  })
  expect(text).toBe(
    `DL 2.47 (Wii Memcard Manager 1.0.0)

You (on frame 40): Why did I drop it?

Claude: You were free on [38].

Looked at: frames 30 to 50; Marth frame data
Marked wrong: I was in lag

You: And then?

Claude: Dash.

Couldn't check: 12

You: What now?

Error: No connection.`
  )
})
