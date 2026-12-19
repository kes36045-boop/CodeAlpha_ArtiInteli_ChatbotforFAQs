# Askwise Live FAQ Assistant

A lightweight browser app for collecting local FAQ notes and searching
English-language Wikipedia live. Chat replies show article excerpts with
clickable citations instead of presenting saved sample answers as verified
facts.

## Run it

Open `index.html` in a modern browser with an internet connection. No server,
API key, or package installation is needed.

## Use it

- Add question-and-answer notes with the **+** button in the FAQ library.
- Ask a question in the chat or select a saved FAQ question to search it live.
- Remove FAQs from the library with the **×** button.
- The FAQ library is saved in this browser using local storage.
- Chat questions are sent to the Wikimedia API and are not answered from the
  locally saved FAQ answers.

## Live sources and limitations

Each chat question triggers a new request to the Wikimedia search API. The
assistant displays up to three live search excerpts with links to their
Wikipedia articles; it does not generate or independently fact-check claims.
Wikipedia is collaboratively edited and can lag behind current events. Verify
important or time-sensitive information against the primary references linked
from each article. This is not a general web search and may not find official
product-support information. Search queries are sent to Wikimedia; saved FAQ
notes remain in local browser storage.
