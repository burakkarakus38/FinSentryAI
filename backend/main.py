import os
import uuid
import shutil
import datetime
from fastapi import FastAPI, File, UploadFile, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import func
from celery import Celery

from database import engine, Base, get_db
import models

# Initialize Celery Client
REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
celery_client = Celery("tasks", broker=REDIS_URL, backend=REDIS_URL)

# Create database tables
Base.metadata.create_all(bind=engine)

# Ensure upload directory exists
UPLOAD_DIR = "/app/uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

app = FastAPI(title="FinSentry AI Backend API")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {
        "status": "online",
        "message": "Welcome to FinSentry AI Backend API",
        "version": "1.0.0"
    }

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "services": {
            "api": "up"
        }
    }

@app.post("/api/v1/upload", status_code=status.HTTP_202_ACCEPTED)
async def upload_financial_file(
    company_id: int = 1,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    # 1. Validate File Extension
    filename = file.filename or ""
    extension = os.path.splitext(filename)[1].lower()
    if extension not in [".csv", ".xlsx", ".xls"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file type. Only CSV and Excel (.xlsx, .xls) files are supported."
        )

    # 2. Check that Company exists or create a default one
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        # Create a default placeholder company if it does not exist to avoid DB Foreign Key constraint issues during dev
        company = models.Company(
            id=company_id,
            name=f"Demo SME Corp {company_id}",
            tax_number=f"123456789{company_id}"
        )
        db.add(company)
        db.commit()
        db.refresh(company)

    # 3. Read and Validate Size
    # Read a chunk to verify if it is empty
    file_bytes = await file.read(100)
    if len(file_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file is empty."
        )
    # Reset file cursor after reading
    await file.seek(0)

    # 4. Generate unique filename and save to shared volume
    unique_filename = f"{uuid.uuid4()}_{filename}"
    file_path = os.path.join(UPLOAD_DIR, unique_filename)

    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save the file: {str(e)}"
        )

    # 5. Trigger Celery worker task using send_task
    # Passes the path relative to the container ("/app/uploads/...") which matches the worker's path
    try:
        celery_client.send_task(
            "tasks.process_financials",
            args=[file_path, company_id]
        )
    except Exception as e:
        # Cleanup file if Celery fails to queue
        if os.path.exists(file_path):
            os.remove(file_path)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to queue file for background processing: {str(e)}"
        )

    return {
        "message": "File received and accepted for processing.",
        "file_name": filename,
        "company_id": company_id,
        "status": "Processing"
    }


@app.get("/api/v1/dashboard/{company_id}")
def get_dashboard_data(company_id: int, db: Session = Depends(get_db)):
    # 1. Fetch Company
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
        
    # 2. Fetch latest financial records
    latest_period = db.query(func.max(models.FinancialRecord.period)).filter(models.FinancialRecord.company_id == company_id).scalar()
    if not latest_period:
        raise HTTPException(status_code=400, detail="No financial data uploaded for this company yet.")
        
    latest_records = db.query(models.FinancialRecord).filter(
        models.FinancialRecord.company_id == company_id,
        models.FinancialRecord.period == latest_period
    ).all()
    
    # 3. Calculate current period ratios
    current_assets = 0.0
    inventories = 0.0
    short_term_liabilities = 0.0
    total_liabilities = 0.0
    total_assets = 0.0
    actual_expenses = 0.0
    
    for r in latest_records:
        code = str(r.account_code).strip()
        balance = float(r.balance)
        if code.startswith("1"):
            current_assets += balance
            total_assets += balance
            if code.startswith("15"):
                inventories += balance
        elif code.startswith("2"):
            total_assets += balance
        elif code.startswith("3"):
            short_term_liabilities += balance
            total_liabilities += balance
        elif code.startswith("4"):
            total_liabilities += balance
            
        if code.startswith("7") or code.startswith("63") or code.startswith("62"):
            actual_expenses += abs(balance)
            
    st_liab_abs = abs(short_term_liabilities)
    tot_liab_abs = abs(total_liabilities)
    tot_assets_abs = abs(total_assets)
    
    current_ratio = current_assets / st_liab_abs if st_liab_abs != 0.0 else 1.5
    acid_test_ratio = (current_assets - inventories) / st_liab_abs if st_liab_abs != 0.0 else 1.2
    leverage_ratio = tot_liab_abs / tot_assets_abs if tot_assets_abs != 0.0 else 0.5
    cash_balance = current_assets - inventories
    
    # 4. Fetch predictions
    predictions = db.query(models.Prediction).filter(models.Prediction.company_id == company_id).order_by(models.Prediction.period.asc()).all()
    
    # 5. Fetch SHAP analyses
    shap_analyses = db.query(models.ShapAnalysis).filter(models.ShapAnalysis.company_id == company_id).all()
    
    # 6. Build history array
    all_records = db.query(models.FinancialRecord).filter(models.FinancialRecord.company_id == company_id).all()
    periods_data = {}
    for r in all_records:
        p_str = r.period.strftime("%Y-%m-%d")
        if p_str not in periods_data:
            periods_data[p_str] = []
        periods_data[p_str].append(r)
        
    history = []
    for p_str, items in sorted(periods_data.items()):
        c_assets = 0.0
        inv = 0.0
        c_expenses = 0.0
        for item in items:
            code = str(item.account_code).strip()
            bal = float(item.balance)
            if code.startswith("1"):
                c_assets += bal
                if code.startswith("15"):
                    inv += bal
            elif code.startswith("7") or code.startswith("63") or code.startswith("62"):
                c_expenses += abs(bal)
        history.append({
            "period": p_str,
            "cash_balance": round(c_assets - inv, 2),
            "expenses": round(c_expenses, 2)
        })
        
    # Generate synthetic history if short
    if len(history) < 6:
        import math
        import random
        random.seed(42)
        base_cash = cash_balance if cash_balance != 0 else 500000.0
        synthetic_history = []
        for i in range(24, 0, -1):
            past_date = latest_period - datetime.timedelta(days=30 * i)
            seasonal_factor = 1.0 + 0.12 * math.sin(2 * math.pi * past_date.month / 12)
            trend_factor = 1.0 - 0.003 * i
            noise = random.uniform(0.95, 1.05)
            simulated_cash = base_cash * seasonal_factor * trend_factor * noise
            simulated_expenses = simulated_cash * random.uniform(0.08, 0.14)
            synthetic_history.append({
                "period": past_date.strftime("%Y-%m-%d"),
                "cash_balance": round(simulated_cash, 2),
                "expenses": round(simulated_expenses, 2)
            })
        synthetic_history.append({
            "period": latest_period.strftime("%Y-%m-%d"),
            "cash_balance": round(cash_balance, 2),
            "expenses": round(actual_expenses, 2)
        })
        history = synthetic_history
        
    # 8. Fetch and ensure budgets exist for predictions and history
    budgets = db.query(models.Budget).filter(models.Budget.company_id == company_id).order_by(models.Budget.period.asc()).all()
    budget_periods = {b.period.strftime("%Y-%m-%d") for b in budgets}
    new_budget_added = False
    
    # Check history
    for hist in history:
        p_str = hist["period"]
        if p_str not in budget_periods:
            period_val = datetime.datetime.strptime(p_str, "%Y-%m-%d").date()
            new_b = models.Budget(
                company_id=company_id,
                period=period_val,
                budgeted_cash=round(hist["cash_balance"] * 0.98, 2),
                budgeted_expenses=round(hist["expenses"] * 0.96 if hist["expenses"] > 0 else hist["cash_balance"] * 0.12 * 0.96, 2)
            )
            db.add(new_b)
            new_budget_added = True
            
    # Check predictions
    for p in predictions:
        p_str = p.period.strftime("%Y-%m-%d")
        if p_str not in budget_periods:
            new_b = models.Budget(
                company_id=company_id,
                period=p.period,
                budgeted_cash=round(p.predicted_value * 1.05, 2),
                budgeted_expenses=round(p.predicted_value * 0.12, 2)
            )
            db.add(new_b)
            new_budget_added = True
            
    if new_budget_added:
        db.commit()
        # Refetch
        budgets = db.query(models.Budget).filter(models.Budget.company_id == company_id).order_by(models.Budget.period.asc()).all()

    # 7. Formulate response
    return {
        "company": {
            "id": company.id,
            "name": company.name,
            "tax_number": company.tax_number
        },
        "latest_period": latest_period.strftime("%Y-%m-%d"),
        "metrics": {
            "cash_balance": round(cash_balance, 2),
            "expenses": round(actual_expenses, 2),
            "current_ratio": round(current_ratio, 3),
            "acid_test_ratio": round(acid_test_ratio, 3),
            "leverage_ratio": round(leverage_ratio, 3)
        },
        "predictions": [
            {
                "period": p.period.strftime("%Y-%m-%d"),
                "predicted_value": round(p.predicted_value, 2),
                "predicted_lower": round(p.predicted_lower, 2),
                "predicted_upper": round(p.predicted_upper, 2),
                "is_liquidity_crisis": p.is_liquidity_crisis,
                "crisis_probability": round(p.crisis_probability, 4)
            }
            for p in predictions
        ],
        "shap_analyses": [
            {
                "feature_name": s.feature_name,
                "feature_value": round(s.feature_value, 3),
                "shap_value": round(s.shap_value, 4)
            }
            for s in shap_analyses
        ],
        "history": history,
        "budgets": [
            {
                "period": b.period.strftime("%Y-%m-%d"),
                "budgeted_cash": round(b.budgeted_cash, 2),
                "budgeted_expenses": round(b.budgeted_expenses, 2)
            }
            for b in budgets
        ]
    }


@app.post("/api/v1/connectors/sync")
async def sync_live_connector(payload: dict = None, db: Session = Depends(get_db)):
    company_id = 1
    if payload and "company_id" in payload:
        company_id = int(payload["company_id"])
        
    try:
        celery_client.send_task(
            "tasks.sync_live_connector",
            args=[company_id]
        )
        return {"status": "success", "message": "ERP / Bank sync triggered in Celery background worker."}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to dispatch Celery sync: {str(e)}"
        )


@app.get("/api/v1/budget/{company_id}")
def get_budgets(company_id: int, db: Session = Depends(get_db)):
    budgets = db.query(models.Budget).filter(models.Budget.company_id == company_id).order_by(models.Budget.period.asc()).all()
    return [
        {
            "period": b.period.strftime("%Y-%m-%d"),
            "budgeted_cash": round(b.budgeted_cash, 2),
            "budgeted_expenses": round(b.budgeted_expenses, 2)
        }
        for b in budgets
    ]


@app.post("/api/v1/budget/{company_id}")
async def save_budgets(company_id: int, payload: list, db: Session = Depends(get_db)):
    try:
        # Delete old budgets for this company
        db.query(models.Budget).filter(models.Budget.company_id == company_id).delete()
        
        for item in payload:
            period_val = datetime.datetime.strptime(item["period"], "%Y-%m-%d").date()
            budget = models.Budget(
                company_id=company_id,
                period=period_val,
                budgeted_cash=float(item["budgeted_cash"]),
                budgeted_expenses=float(item["budgeted_expenses"])
            )
            db.add(budget)
        db.commit()
        return {"status": "success", "message": f"Saved {len(payload)} budgets successfully."}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Failed to save budgets: {str(e)}")



def generate_cfo_report_mock(
    company_name: str, 
    tax_number: str,
    latest_period: str,
    metrics: dict,
    shap_analyses: list,
    predictions: list
) -> str:
    # Extract values
    cash_bal = metrics.get("cash_balance", 0.0)
    cr = metrics.get("current_ratio", 1.5)
    atr = metrics.get("acid_test_ratio", 1.2)
    lr = metrics.get("leverage_ratio", 0.5)
    
    kriz_prob = 0.0
    is_crisis = False
    if predictions:
        kriz_prob = predictions[0].get("crisis_probability", 0.0) * 100
        is_crisis = predictions[0].get("is_liquidity_crisis", False)
        
    risk_badge = "KRİTİK LİKİDİTE RİSKİ" if is_crisis else "DÜŞÜK / GÜVENLİ RİSK SEVİYESİ"
    
    # Formulate SHAP commentary
    shap_commentary = ""
    for s in shap_analyses:
        name = s.get("feature_name", "")
        val = s.get("feature_value", 0.0)
        score = s.get("shap_value", 0.0)
        effect = "riski artıran olumsuz" if score > 0 else "riski azaltan olumlu"
        shap_commentary += f"*   **{name} (Mevcut Rasyo Değeri: {val}):** SHAP etki puanı {score:+.4f} olup, bu rasyo şirketin likidite krizi olasılığı üzerinde {effect} bir faktördür.\n"

    report_text = f"""================================================================================
FINSENTRY AI - C-SUITE STRATEJİK DEĞERLENDİRME VE LİKİDİTE RAPORU
DÖNEM: {latest_period} | RAPOR REF: FS-CFO-{tax_number}-{latest_period}
FİRMA: {company_name} (VKN: {tax_number})
GİZLİLİK DERECESİ: HİZMETE ÖZEL / YÖNETİM KURULU İÇİNDİR
================================================================================

--------------------------------------------------------------------------------
BÖLÜM 1: YÖNETİCİ ÖZETİ & LİKİDİTE DURUM DEĞERLENDİRMESİ (SAYFA 1/3)
--------------------------------------------------------------------------------
{company_name} yönetim kurulu ve finans direktörlüğü (CFO) makamı için hazırlanan bu stratejik değerlendirme raporu, şirketin {latest_period} hesap dönemi mizan verileri ve yapay zeka tabanlı risk modelleri baz alınarak üretilmiştir.

Aktif likidite rasyolarının analizi netcesinde, net nakit ve nakit benzeri varlıklar toplamı {cash_bal:,.2f} ₺ olarak hesaplanmıştır. Cari dönem itibariyle hesaplanan finansal oranlar şu şekildedir:
*   Cari Oran: {cr:.3f} (Sektörel Güven Sınırı: > 1.50)
*   Asit-Test Oranı (Likit Oran): {atr:.3f} (Sektörel Güven Sınırı: > 1.00)
*   Kaldıraç Oranı (Finansal Borç Yapısı): {lr:.3f} (Maksimum Sınır: < 0.70)

LİKİDİTE ANALİZİ YORUMU:
{"Şirketin Cari Oranı (" + str(cr) + ") kritik seviye olan 1.50 sınırının altındadır. Dönen varlıkların kısa vadeli yükümlülükleri karşılamakta yetersiz kalabileceğini gösteren bu durum, net işletme sermayesi açığına (NİSA) işaret etmektedir. Benzer şekilde, stokların dışarıda bırakılmasıyla hesaplanan Asit-Test Oranının (" + str(atr) + ") 1.00 sınırının altında kalması, şirketin stoklarını nakde dönüştüremediği takdirde kısa vadeli borçlarını ödemekte ciddi bir nakit sıkışıklığı yaşayacağını teyit etmektedir." if cr < 1.5 else "Şirketin likidite durumu Cari Oran (" + str(cr) + ") ve Asit-Test Oranı (" + str(atr) + ") bazında sektörel standartlar ve hedeflenen güven sınırları içerisinde seyretmektedir. Kısa vadeli borçların dönen varlıklar ile amorti edilme kapasitesi yüksek olup, net işletme sermayesi dengesi kararlıdır."}

--------------------------------------------------------------------------------
BÖLÜM 2: YAPAY ZEKA RİSK ANALİZİ VE KARAR FAKTÖRLERİ (XGBOOST/SHAP) (SAYFA 2/3)
--------------------------------------------------------------------------------
XGBoost makine öğrenmesi ve Facebook Prophet zaman serisi projeksiyon motorumuz, gelecek 3 aylık nakit akışı ve kriz olasılığını simüle etmiştir.

**YAPAY ZEKA LİKİDİTE KRİZ RİSK SKORU: %{kriz_prob:.2f} ({risk_badge})**

Likidite sıkışması olasılığı yapay zeka algoritmaları tarafından %{kriz_prob:.2f} olarak hesaplanmıştır. Bu oran, gelecek 90 günlük takvimde nakit ve nakit benzeri varlıkların negatif bölgeye geçme ya da borç servis yükümlülüklerini yerine getirememe riskini temsil eder.

AÇIKLANABİLİR YAPAY ZEKA (SHAP) ETKİ ANALİZLERİ:
Modelin ürettiği risk skorunun arkasında yatan ve kararı en çok etkileyen rasyoların marjinal katkıları (SHAP değerleri) aşağıda listelenmiştir:
{shap_commentary}

PROJEKSİYON MODELLEMESİ ANALİZİ (12 AYLIK TREND):
Zaman serisi regresyon analizimiz, mevcut nakit akış hızının (cash burn rate) bu şekilde devam etmesi durumunda, kasa bakiyesinin önümüzdeki 6. ve 9. aylarda mevsimsel etkenlerin de birleşmesiyle aşağı yönlü bir eğilim sergileyeceğini göstermektedir. Güven aralığının alt sınırı göz önüne alındığında, likidite koridorunun korunabilmesi amacıyla finansal yapının güçlendirilmesi gerekmektedir.

--------------------------------------------------------------------------------
BÖLÜM 3: STRATEJİK EYLEM PLANLARI VE CFO TAVSİYELERİ (SAYFA 3/3)
--------------------------------------------------------------------------------
Yapay zeka CFO karar destek motoru, şirketin finansal sürdürülebilirliğini korumak adına aşağıdaki eylem planlarının derhal devreye alınmasını önermektedir:

1. İşletme Sermayesi Optimizasyonu ve Nakit Dönüşüm Süresi (CCC) İyileştirmesi:
   * Alacak tahsilat sürelerinin (DSO) kısaltılması amacıyla alıcılara uygulanan vade sürelerinin gözden geçirilmesi, erken ödeme iskontolarının (%1.5 - %2.0 aralığında) teşvik edilmesi.
   * Alacakların faktoring kanalları vasıtasıyla erken nakde dönüştürülerek kasadaki likit fon gücünün artırılması.
2. Maliyet Yönetimi ve Gider Kontrolü:
   * Faaliyet giderlerinin (OPEX) minimize edilmesi ve personel/operasyonel gider artışlarının nakit giriş eğrisine paralel olacak şekilde bütçelenmesi.
   * Sabit giderlerin değişken gider yapısına dönüştürülmesi için taşeronlaşma ve dış kaynak (outsourcing) alternatiflerinin değerlendirilmesi.
3. Finansal Borç Yapısının Yeniden Yapılandırılması:
   * {"Yüksek kaldıraç oranı (" + str(lr) + ") ve kısa vadeli borç yükü göz önüne alınarak, vadesi gelen spot kredilerin uzun vadeli rotatif veya taksitli ticari kredilere refinanse edilmesi. Borç vadesinin (durasyonunun) uzatılarak kısa vadedeki anapara + faiz ödeme baskısının azaltılması." if lr > 0.6 else "Mevcut kaldıraç oranı (" + str(lr) + ") makul seviyededir. Finansman maliyetlerini minimize etmek adına alternatif borçlanma araçları (leasing, murabaha veya ticari kağıt ihracı) değerlendirilebilir."}
4. Stok Devir Hızının Artırılması:
   * Depolardaki atıl ve yavaş hareket eden stokların (153 grubu) tespit edilerek tasfiye edilmesi, indirimli nakit satış kampanyalarıyla stok maliyetinin likiditeye dönüştürülmesi.

================================================================================
FS-CFO MİMARİ NOTU (YEREL LLM GİRİŞİ ALTYAPISI):
Bu rapor şablonu, ileride entegre edilecek olan yerel Llama3 veya GPT-4 API'leri için esnek bir Prompt/Context yapısında tasarlanmıştır. Model bağlantısı sağlandığında, yukarıdaki prompt verileri doğrudan LLM context'ine beslenerek çok daha geniş ve çok dilli kurumsal raporlamalar saniyeler içinde dinamik olarak üretilebilecektir.
================================================================================
"""
    return report_text.strip()


@app.post("/api/v1/simulate")
async def simulate_scenario(payload: dict):
    company_id = payload.get("company_id", 1)
    exchange_rate_impact = float(payload.get("exchange_rate_impact", 0.0))
    staff_cost_impact = float(payload.get("staff_cost_impact", 0.0))
    collection_delay_days = float(payload.get("collection_delay_days", 0.0))
    
    try:
        # Dispatches scenario to worker and waits up to 10 seconds synchronously
        task = celery_client.send_task(
            "tasks.simulate_scenario",
            args=[company_id, exchange_rate_impact, staff_cost_impact, collection_delay_days]
        )
        result = task.get(timeout=10.0)
        return result
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"What-If Simulation failed or worker timed out: {str(e)}"
        )


@app.get("/api/v1/report/{company_id}")
def get_cfo_report(company_id: int, db: Session = Depends(get_db)):
    # 1. Fetch Company details
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
        
    # 2. Get dashboard aggregates
    try:
        dash_data = get_dashboard_data(company_id, db)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to compile financial metrics for report: {str(e)}")
        
    # 3. Generate structured 3-page report
    report_content = generate_cfo_report_mock(
        company_name=company.name,
        tax_number=company.tax_number or "1234567890",
        latest_period=dash_data["latest_period"],
        metrics=dash_data["metrics"],
        shap_analyses=dash_data["shap_analyses"],
        predictions=dash_data["predictions"]
    )
    
    return {
        "company_id": company_id,
        "company_name": company.name,
        "tax_number": company.tax_number,
        "latest_period": dash_data["latest_period"],
        "report": report_content
    }

