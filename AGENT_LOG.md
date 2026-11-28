# Agent log

One entry per agent session, newest at the bottom. Be honest: what went wrong is the useful part.

 Copy this block for each session:

## YYYY-MM-DD · <short title>
- Goal:
- Delegated:
- Checkpoints:
- Went wrong:
- Changed by hand:

## 2026-11-28 . MCP integration
- Goal: Connect the MCP server to Gemini CLI and verify tool discovery and communication.
- Delegated: Asked Gemini what lecture 7 covers.
- Checkpoints: Successfully connected the MCP server and verified that both find_lecture and list_lectures were discovered using the /mcp command.
- Went wrong: Gemini took several minutes to process the request. An earlier initialization test also produced a TypeError because the params object was missing.
- Changed by hand: Fixed the protocolVersion handling in server.js and updated Gemini CLI to the latest available version.

## 2026-11-28 . Description experiment
- Goal: Evaluate how the tool description affects Gemini's tool selection.
- Delegated: Asked Gemini the same question about lecture 7 after modifying the tool description.
- Checkpoints: Checked tool availability and attempted to compare tool selection and response behavior.
- Went wrong: No errors occurred during the second experiment.
- Changed by hand: Modified the description of the find_lecture tool to make it less specific.

- Went wrong: Gemini CLI exceeded the free-tier input
  token rate limit of 250,000 tokens per minute.
  The implementation was interrupted during repository
  analysis. Several source files were read repeatedly.
