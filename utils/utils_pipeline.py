import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin

def fill_heart_rate_nulls(df):
  df = df.copy()

  # same logic as train but will appleid away from the train
  heart_rate_mean = df['heart_rate'].median()
  df['heart_rate'] = df['heart_rate'].fillna(heart_rate_mean)

  return df

def clip_outliers(df):
  # same logic as train but will appleid away from the train
  df = df.copy()
  num_cols = df.select_dtypes(include=["float64", "int64"]).columns

  df[num_cols] = df[num_cols].clip(
      df[num_cols].quantile(0.01),
      df[num_cols].quantile(0.99),
      axis=1
  )

  return df

def add_features(df):
  df = df.copy()

  df["hand_acc_mag"] = (df["hand acceleration X ±16g"]**2 +
                      df["hand acceleration Y ±16g"]**2 +
                      df["hand acceleration Z ±16g"]**2) ** 0.5

  df["chest_acc_mag"] = (df["chest acceleration X ±16g"]**2 +
                       df["chest acceleration Y ±16g"]**2 +
                       df["chest acceleration Z ±16g"]**2) ** 0.5

  df["ankle_acc_mag"] = (df["ankle acceleration X ±16g"]**2 +
                       df["ankle acceleration Y ±16g"]**2 +
                       df["ankle acceleration Z ±16g"]**2) ** 0.5

  df["hand_gyro_mag"] = (df["hand gyroscope X"]**2 +
                       df["hand gyroscope Y"]**2 +
                       df["hand gyroscope Z"]**2) ** 0.5

  df["hand_ankle_ratio"] = df["hand_acc_mag"] / (df["ankle_acc_mag"] + 1e-6)
  df["chest_stability"] = 1 / (df["chest_acc_mag"] + 1e-6)

  return df


class FeatureEngineer(BaseEstimator, TransformerMixin):
    def fit(self, X, y=None):
        return self

    def transform(self, X):
        X = X.copy()

        if isinstance(X, pd.Series):
            X = X.to_frame()
        elif not isinstance(X, pd.DataFrame):
            X = pd.DataFrame(X)

        X = fill_heart_rate_nulls(X)
        X = clip_outliers(X)
        X = add_features(X)

        return X
