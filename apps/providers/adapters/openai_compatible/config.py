"""OpenAI-compatible LLM configuration."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from ...base import BaseLLMConfig, BaseLLMSettings
from .catalog import DEFAULT_LLM_MODEL, LLM_MODELS


class OpenAICompatibleAuth(BaseModel):
    """Both are stored together, encrypted, under Integrations: the address of a
    private server is as sensitive as its key, and it can change on restart."""

    api_key: str | list[str] = Field(
        description="API key for the server.",
        json_schema_extra={"secret": True},
    )
    base_url: str = Field(
        description="The server's base URL, usually ending in /v1 (also called API base or endpoint).",
        json_schema_extra={"secret": True},
    )


class OpenAICompatibleLLMSettings(BaseLLMSettings):
    """Standard LLM sampling knobs."""


class OpenAICompatibleLLMConfig(OpenAICompatibleAuth, OpenAICompatibleLLMSettings, BaseLLMConfig):
    """Any OpenAI-compatible chat server at its own base URL."""

    name: str = "OpenAI-compatible"

    provider: Literal["openai_compatible"] = "openai_compatible"
    model: str = Field(
        default=DEFAULT_LLM_MODEL,
        description="Model name exactly as the server lists it.",
        json_schema_extra={
            "examples": list(LLM_MODELS),
            "allow_custom_input": True,
        },
    )
