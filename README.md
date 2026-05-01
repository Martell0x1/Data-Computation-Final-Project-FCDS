# DataComputationProject

Human activity classification app with a Flask backend, an Angular frontend, and a trained SVM model.

The project accepts wearable sensor readings from hand, chest, and ankle devices, then predicts an activity state such as:

- sitting
- standing
- ironing
- vacuum cleaning
- ascending stairs
- descending stairs
- walking
- Nordic walking
- cycling
- running
- rope jumping

## Project Structure

```text
.
├── app.py                    Flask API
├── Dockerfile                Backend Docker image
├── docker-compose.yml        Multi-container app setup
├── payloads.txt              Sample sensor payloads
├── requirements.txt          Backend Python dependencies
├── smv_model_artifact.pkl    Trained SVM pipeline artifact
├── utils/
│   └── utils_pipeline.py     Feature engineering helpers
└── frontend/
    ├── Dockerfile            Frontend Docker image
    ├── nginx.conf            Nginx reverse proxy for /predict
    ├── package.json
    └── src/
```

## Features

- Flask prediction API at `/predict`
- Angular UI for entering sensor values manually
- Built-in sample loader in the frontend
- Extra sample payload cycling from `payloads.txt`
- Docker Compose setup for running frontend and backend together
- Nginx reverse proxy in the frontend container so the browser can call `/predict`

## Tech Stack

- Backend: Flask, pandas, scikit-learn, joblib
- Frontend: Angular 21
- Serving: Nginx
- Containerization: Docker, Docker Compose

## Requirements

For local development:

- Python 3.10+ or 3.11+
- Node.js 20+
- npm

For containerized usage:

- Docker
- Docker Compose

## Running with Docker Compose

This is the easiest way to run the whole app.

```bash
docker compose up --build
```

After startup:

- Frontend: `http://localhost:8080`
- Backend: `http://localhost:5000`

Useful commands:

```bash
docker compose down
docker compose logs frontend
docker compose logs backend
```

## Running Locally

### 1. Start the backend

Create and activate a virtual environment, then install dependencies:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Run the Flask app:

```bash
python app.py
```

The backend will be available at `http://localhost:5000`.

### 2. Start the frontend

In a separate terminal:

```bash
cd frontend
npm install
npm start
```

The Angular dev server will be available at `http://localhost:4200`.

In local development, the frontend uses `proxy.conf.json` so `/predict` is forwarded to `http://127.0.0.1:5000`.

## API

### `GET /`

Health check endpoint.

Example response:

```text
SVM API is running
```

### `POST /predict`

Accepts a JSON payload containing raw sensor readings and returns the predicted activity state.

Example request:

```json
{
  "heart_rate": 100.0,
  "hand temperature (°C)": 30.375,
  "hand acceleration X ±16g": 2.2153,
  "hand acceleration Y ±16g": 8.27915,
  "hand acceleration Z ±16g": 5.58753,
  "hand gyroscope X": -0.00475004,
  "hand gyroscope Y": 0.0375788,
  "hand gyroscope Z": -0.011145,
  "hand magnetometer X": 8.932,
  "hand magnetometer Y": -67.9326,
  "hand magnetometer Z": -19.9755,
  "chest temperature (°C)": 32.1875,
  "chest acceleration X ±16g": 0.124482,
  "chest acceleration Y ±16g": 9.65003,
  "chest acceleration Z ±16g": -1.65181,
  "chest gyroscope X": 0.0366684,
  "chest gyroscope Y": 0.0165592,
  "chest gyroscope Z": -0.0527913,
  "chest magnetometer X": 0.567566,
  "chest magnetometer Y": -50.7269,
  "chest magnetometer Z": 44.2728,
  "ankle temperature (°C)": 30.75,
  "ankle acceleration X ±16g": 9.73855,
  "ankle acceleration Y ±16g": -1.84761,
  "ankle acceleration Z ±16g": 0.0951561,
  "ankle gyroscope X": 0.00290826,
  "ankle gyroscope Y": -0.0277138,
  "ankle gyroscope Z": 0.00175228,
  "ankle magnetometer X": -61.1081,
  "ankle magnetometer Y": -36.8636,
  "ankle magnetometer Z": -58.3696
}
```

Example response:

```json
{
  "state": "cycling",
  "Result: ": "cycling"
}
```

Example with `curl`:

```bash
curl -X POST http://localhost:5000/predict \
  -H "Content-Type: application/json" \
  -d @sample.json
```

## Sample Payloads

The file `payloads.txt` contains multiple example payloads for different activities.

The frontend supports:

- `Load sample data` for a built-in default example
- `Load more sample payloads` to cycle through the examples from `payloads.txt`

## Notes

- The backend model artifact expects a matching feature order; the API reorders incoming JSON fields before prediction.
- The model artifact is currently paired with `scikit-learn==1.6.1`, which is pinned in `requirements.txt`.
- In Docker, the frontend container proxies `/predict` to the backend container using Nginx.

## Troubleshooting

### Frontend opens but prediction fails

Rebuild the containers after frontend or Docker config changes:

```bash
docker compose up --build
```

Then inspect logs if needed:

```bash
docker compose logs frontend backend
```

### `ERR_NAME_NOT_RESOLVED` for `backend`

The browser cannot resolve Docker service names directly. The frontend should call `/predict`, and the frontend container's Nginx config proxies that request to the backend service internally.

### `403 Forbidden` on `localhost:8080`

This usually means the frontend image was built with the wrong Angular output path or stale image layers. Rebuild the frontend image with:

```bash
docker compose up --build
```
