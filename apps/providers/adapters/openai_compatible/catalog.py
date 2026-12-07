"""OpenAI-compatible model catalog.

The server decides which models exist, so any model name is accepted; these
are only suggestions in the picker.
"""

LLM_MODELS: tuple[str, ...] = (
    "gemma-4-26b-a4b",
)

DEFAULT_LLM_MODEL = "gemma-4-26b-a4b"
