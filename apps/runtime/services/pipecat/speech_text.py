"""Keep text that isn't meant to be heard out of the voice.

Models sometimes write stage directions ("[call ends]", "[pause]") or a bit of
markdown ("**", "#", "- " bullets) even when told not to; the voice would read
them out. This sits between the LLM and the TTS and removes them as the reply
streams in, so a bracket split across chunks is still caught. Hold messages
and other spoken lines (TTSSpeakFrame) don't pass through it.
"""

from __future__ import annotations

from pipecat.frames.frames import Frame, LLMFullResponseEndFrame, LLMFullResponseStartFrame, LLMTextFrame
from pipecat.processors.frame_processor import FrameDirection, FrameProcessor

# Models also sometimes write a tool's data as text ("{...}", a ```json block)
# instead of calling the tool; that is dropped too.
#
# Longer than this inside "[...]" is probably real text with a stray "[":
# give it back rather than swallow the rest of the reply.
MAX_BRACKET_CHARS = 80
_MARKS = str.maketrans("", "", "*#`")


class SpeechTextCleaner:
    """Streaming state, no Pipecat types (easy to test chunk by chunk)."""

    def __init__(self) -> None:
        self.reset()

    def reset(self) -> None:
        self._bracket: str | None = None  # text inside an open "[", if any
        self._braces = 0  # depth inside "{...}": data (a call record), never speech
        self._fence = False  # inside a ``` code block
        self._ticks = 0  # backticks in a row, across chunks
        self._line_start = True

    def feed(self, chunk: str) -> str:
        out: list[str] = []
        for ch in chunk:
            # ``` code blocks: everything inside is dropped (e.g. ```json {...} ```).
            if ch == "`":
                self._ticks += 1
                if self._ticks == 3:
                    self._fence = not self._fence
                    self._ticks = 0
                continue
            self._ticks = 0
            if self._fence:
                continue
            # {...}: the model wrote data instead of calling a tool. Never spoken.
            if self._braces:
                self._braces += 1 if ch == "{" else -1 if ch == "}" else 0
                continue
            if ch == "{" and self._bracket is None:
                self._braces = 1
                continue
            if self._bracket is not None:
                if ch == "]":
                    self._bracket = None  # a stage direction: drop it
                elif ch == "\n" or len(self._bracket) >= MAX_BRACKET_CHARS:
                    out.append(self._bracket + ch)  # not a direction after all
                    self._bracket = None
                else:
                    self._bracket += ch
                continue
            if ch == "[":
                self._bracket = ""
                continue
            out.append(ch)
        text = "".join(out).translate(_MARKS)
        return self._drop_bullets(text)

    def flush(self) -> str:
        """End of the reply: an unclosed "[" gives its text back; an unclosed
        code block or "{" stays dropped."""
        left = "" if (self._fence or self._braces) else (self._bracket or "")
        self.reset()
        return left.translate(_MARKS)

    def _drop_bullets(self, text: str) -> str:
        out: list[str] = []
        for ch in text:
            if self._line_start and ch in "-•" and not out[-1:] == ["-"]:
                self._line_start = False
                continue
            if ch == "\n":
                self._line_start = True
            elif not ch.isspace():
                self._line_start = False
            out.append(ch)
        return "".join(out)


class SpeechTextFilter(FrameProcessor):
    """Pipeline step between the LLM and the TTS (see module doc)."""

    def __init__(self) -> None:
        super().__init__()
        self._cleaner = SpeechTextCleaner()

    async def process_frame(self, frame: Frame, direction: FrameDirection) -> None:
        await super().process_frame(frame, direction)
        if isinstance(frame, LLMFullResponseStartFrame):
            self._cleaner.reset()
        elif isinstance(frame, LLMTextFrame) and direction == FrameDirection.DOWNSTREAM:
            frame.text = self._cleaner.feed(frame.text)
            if not frame.text:
                return
        elif isinstance(frame, LLMFullResponseEndFrame):
            left = self._cleaner.flush()
            if left.strip():
                await self.push_frame(LLMTextFrame(left), direction)
        await self.push_frame(frame, direction)
