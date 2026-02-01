# ai-model-deploy

## Purpose
Deploy ML models to cloud platforms. Generates deployment configs, API wrappers, and monitoring setup for Replicate, HuggingFace, Modal, and self-hosted options.

## Usage
```bash
npx ai-model-deploy
npx ai-model-deploy --platform replicate --model ./model
npx ai-model-deploy --platform huggingface --template inference-endpoint
```

## Supported Platforms
- **Replicate** - Easy model hosting with API
- **HuggingFace** - Inference Endpoints
- **Modal** - Serverless GPU functions
- **RunPod** - GPU cloud
- **Self-hosted** - Docker + FastAPI

## What It Generates

### 1. Replicate Deployment
```python
# cog.yaml
build:
  python_version: "3.11"
  python_packages:
    - torch==2.1.0
    - transformers==4.35.0
  gpu: true

predict: "predict.py:Predictor"

# predict.py
from cog import BasePredictor, Input
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

class Predictor(BasePredictor):
    def setup(self):
        self.model = AutoModelForCausalLM.from_pretrained("./model")
        self.tokenizer = AutoTokenizer.from_pretrained("./model")
        
    def predict(
        self,
        prompt: str = Input(description="Input prompt"),
        max_tokens: int = Input(default=256, description="Max output tokens"),
        temperature: float = Input(default=0.7, ge=0, le=2),
    ) -> str:
        inputs = self.tokenizer(prompt, return_tensors="pt")
        outputs = self.model.generate(**inputs, max_new_tokens=max_tokens, temperature=temperature)
        return self.tokenizer.decode(outputs[0], skip_special_tokens=True)
```

### 2. HuggingFace Inference Endpoint
```typescript
// lib/deploy/huggingface.ts
export async function createInferenceEndpoint(options: HFEndpointOptions) {
  const response = await fetch('https://api.endpoints.huggingface.cloud/v2/endpoint', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.HF_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      accountId: options.accountId,
      compute: {
        accelerator: options.gpu || 'gpu',
        instanceType: options.instanceType || 'nvidia-a10g-x1',
        scaling: {
          minReplica: options.minReplicas || 0,
          maxReplica: options.maxReplicas || 1,
        },
      },
      model: {
        framework: 'pytorch',
        repository: options.modelRepo,
        task: options.task || 'text-generation',
      },
      name: options.name,
      provider: { region: options.region || 'us-east-1', vendor: 'aws' },
      type: 'protected',
    }),
  });
  
  return response.json();
}
```

### 3. Modal Deployment
```python
# modal_app.py
import modal

stub = modal.Stub("my-model")

@stub.cls(gpu="A10G", image=modal.Image.debian_slim().pip_install("torch", "transformers"))
class Model:
    @modal.enter()
    def load(self):
        from transformers import AutoModelForCausalLM, AutoTokenizer
        self.model = AutoModelForCausalLM.from_pretrained("model-name")
        self.tokenizer = AutoTokenizer.from_pretrained("model-name")
    
    @modal.method()
    def generate(self, prompt: str, max_tokens: int = 256) -> str:
        inputs = self.tokenizer(prompt, return_tensors="pt").to("cuda")
        outputs = self.model.generate(**inputs, max_new_tokens=max_tokens)
        return self.tokenizer.decode(outputs[0], skip_special_tokens=True)

@stub.function()
@modal.web_endpoint()
def predict(prompt: str, max_tokens: int = 256):
    model = Model()
    return {"output": model.generate.remote(prompt, max_tokens)}
```

### 4. Self-Hosted FastAPI
```python
# server.py
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

app = FastAPI(title="Model API")

# Load model at startup
model = None
tokenizer = None

@app.on_event("startup")
async def load_model():
    global model, tokenizer
    model = AutoModelForCausalLM.from_pretrained("./model")
    tokenizer = AutoTokenizer.from_pretrained("./model")
    if torch.cuda.is_available():
        model = model.to("cuda")

class PredictRequest(BaseModel):
    prompt: str
    max_tokens: int = 256
    temperature: float = 0.7

class PredictResponse(BaseModel):
    output: str
    tokens_used: int

@app.post("/predict", response_model=PredictResponse)
async def predict(request: PredictRequest):
    inputs = tokenizer(request.prompt, return_tensors="pt")
    if torch.cuda.is_available():
        inputs = inputs.to("cuda")
    
    outputs = model.generate(
        **inputs,
        max_new_tokens=request.max_tokens,
        temperature=request.temperature,
    )
    
    output_text = tokenizer.decode(outputs[0], skip_special_tokens=True)
    
    return PredictResponse(
        output=output_text,
        tokens_used=len(outputs[0]),
    )

@app.get("/health")
async def health():
    return {"status": "healthy", "model_loaded": model is not None}
```

### 5. Dockerfile
```dockerfile
# Dockerfile
FROM pytorch/pytorch:2.1.0-cuda12.1-cudnn8-runtime

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]
```

### 6. Client SDK
```typescript
// lib/model-client.ts
export class ModelClient {
  constructor(private baseUrl: string, private apiKey?: string) {}
  
  async predict(prompt: string, options?: PredictOptions): Promise<string> {
    const response = await fetch(`${this.baseUrl}/predict`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey && { Authorization: `Bearer ${this.apiKey}` }),
      },
      body: JSON.stringify({ prompt, ...options }),
    });
    
    if (!response.ok) throw new Error(`Prediction failed: ${response.statusText}`);
    
    const data = await response.json();
    return data.output;
  }
  
  async health(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/health`);
      return response.ok;
    } catch {
      return false;
    }
  }
}

// Usage
const client = new ModelClient('https://your-model.replicate.dev');
const result = await client.predict('Hello, how are you?');
```

### 7. Deploy Script
```bash
#!/bin/bash
# scripts/deploy.sh

PLATFORM=${1:-replicate}

case $PLATFORM in
  replicate)
    cog push r8.im/your-username/your-model
    ;;
  modal)
    modal deploy modal_app.py
    ;;
  docker)
    docker build -t model-api .
    docker push your-registry/model-api
    ;;
  *)
    echo "Unknown platform: $PLATFORM"
    exit 1
    ;;
esac
```

## Interactive Prompts
1. Deployment platform? (replicate/huggingface/modal/self-hosted)
2. Model path or HuggingFace repo?
3. GPU type? (a10g/a100/t4/none)
4. Include client SDK? (y/n)
5. Include monitoring? (y/n)

## Dependencies
Platform-specific:
- Replicate: `cog` CLI
- Modal: `modal` package
- Self-hosted: `fastapi`, `uvicorn`, `torch`

## Output Structure
```
deploy/
  replicate/
    cog.yaml
    predict.py
  modal/
    modal_app.py
  self-hosted/
    server.py
    Dockerfile
    docker-compose.yml
    requirements.txt
lib/
  model-client.ts
scripts/
  deploy.sh
```

## Success Message
```
✅ Model deployment configured!

Platform: Replicate
GPU: A10G

Files created:
  - deploy/replicate/cog.yaml
  - deploy/replicate/predict.py
  - lib/model-client.ts
  - scripts/deploy.sh

Deploy with:
  cd deploy/replicate && cog push r8.im/username/model

Or test locally:
  cog predict -i prompt="Hello"
```
