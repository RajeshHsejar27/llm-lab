# GGUF files are inference weights. The trainer loads the corresponding trainable checkpoint.
TRAINING_SOURCES = {
    "llama3:8b": "unsloth/Meta-Llama-3-8B-Instruct-bnb-4bit",
    "mistral:7b": "unsloth/mistral-7b-instruct-v0.3-bnb-4bit",
    "phi3:mini": "unsloth/Phi-3-mini-4k-instruct-bnb-4bit",
    "gemma2:9b": "unsloth/gemma-2-9b-bnb-4bit",
    "qwen2:7b": "unsloth/Qwen2-7B-Instruct-bnb-4bit",
}


def training_source(model):
    if model.get("remote_model"):
        return None
    if model["name"] == "mistral:latest" and model.get("digest") == "6577803aa9a036369e481d648a2baebb381ebc6e897f2bb9a766a2aa7bfbc1cf":
        return TRAINING_SOURCES["mistral:7b"]
    return TRAINING_SOURCES.get(model["name"])
