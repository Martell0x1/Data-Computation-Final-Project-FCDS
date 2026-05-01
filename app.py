import __main__

from flask import Flask, jsonify, request
import joblib
import pandas as pd

from utils.utils_pipeline import FeatureEngineer

app = Flask(__name__)

# The trained pipeline was serialized with FeatureEngineer referenced from __main__.
__main__.FeatureEngineer = FeatureEngineer
model = joblib.load("smv_model_artifact.pkl")
ENGINEERED_FEATURES = {
    "hand_acc_mag",
    "chest_acc_mag",
    "ankle_acc_mag",
    "hand_gyro_mag",
    "hand_ankle_ratio",
    "chest_stability",
}
RAW_FEATURE_ORDER = [
    feature_name
    for feature_name in model.named_steps["scaler"].feature_names_in_
    if feature_name not in ENGINEERED_FEATURES
]


@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    return response

@app.route("/")
def home():
    return "SVM API is running"


@app.route("/predict", methods=["POST", "OPTIONS"])
def predict():
    try:
        if request.method == "OPTIONS":
            return ("", 204)

        data = request.get_json()
        if not data:
            return jsonify({
                "error": "Request body must be valid JSON."
            }), 400

        df = pd.DataFrame([data])
        missing_fields = [field for field in RAW_FEATURE_ORDER if field not in df.columns]
        if missing_fields:
            return jsonify({
                "error": f"Missing required fields: {', '.join(missing_fields)}"
            }), 400

        df = df[RAW_FEATURE_ORDER]
        pred = model.predict(df)
        state = str(pred[0])

        return jsonify({
            "state": state,
            "Result: ": state
        })
    except Exception as ex:
        return jsonify({
            "error": str(ex),
            "Error": str(ex)
        }), 400


if __name__ == "__main__":
    app.run(debug=True)
