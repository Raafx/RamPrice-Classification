from pathlib import Path
from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
import joblib
import pandas as pd
class DataInputFeatures(BaseModel):
    capacity_gb: int              
    clock_speed_mhz:float       
    cas_latency:int               
    release_year:int              
    warranty_years:int            
    ram_type:str                    
    brand:str                       
    form_factor:str                 
    use_case:str                    
    rgb_lighting:float          
    heatsink_included:int         
    

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)

BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = BASE_DIR / "models" / "gb_model_pipeline.joblib"


@app.post("/data_features")
async def predict(data:DataInputFeatures):
    model = joblib.load(MODEL_PATH)
    
    data_input = pd.DataFrame([data.model_dump()])
    
    predcition = round((float(model.predict(data_input)[0])),2)
    
    return {"data_input": data_input.to_dict(orient="records"),
            "prediction":{
                "usd":predcition,
                "rupiah":predcition*18400
            }}

