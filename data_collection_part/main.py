from machine import Pin, ADC, UART
import dht
import time
import network
import ujson
from umqtt.simple import MQTTClient

# Import your specific configuration variables
from config import (
    WIFI_SSID, WIFI_PASS,
    MQTT_BROKER, MQTT_USER, MQTT_PASS
)

# --- CONFIGURATION ---
MQTT_CLIENT_ID = "kb_b6410545428_BOARD"
MQTT_TOPIC = "b6410545428/primary_sensors" 

# My Location
LAT = 13.83563565514565
LON = 100.57332076897386

# --- SENSOR SETUP ---
# KY-015 (DHT11)
sensor_dht = dht.DHT11(Pin(32))

# KY-038 (Sound)
sound_adc = ADC(Pin(33))
sound_adc.atten(ADC.ATTN_11DB)

# KY-018 (Light)
light_adc = ADC(Pin(34))
light_adc.atten(ADC.ATTN_11DB)

# PMS7003 (Dust)
uart_pms = UART(1, baudrate=9600, tx=19, rx=23)

def connect_wifi():
    wlan = network.WLAN(network.STA_IF)
    wlan.active(True)
    if not wlan.isconnected():
        print('Connecting to WiFi...')
        wlan.connect(WIFI_SSID, WIFI_PASS) 
        while not wlan.isconnected():
            time.sleep(0.5)
            print('.', end='')
    print('\nConnected to WiFi! IP:', wlan.ifconfig()[0])

def connect_mqtt():
    # Updated to include your MQTT username and password
    client = MQTTClient(
        client_id=MQTT_CLIENT_ID, 
        server=MQTT_BROKER, 
        user=MQTT_USER, 
        password=MQTT_PASS
    )
    client.connect()
    print('Connected to MQTT Broker!')
    return client

def get_latest_dust():
    pm25, pm10 = None, None
    while uart_pms.any() >= 32:
        if uart_pms.read(1) == b'\x42':
            if uart_pms.read(1) == b'\x4d':
                data = uart_pms.read(30)
                if len(data) == 30:
                    pm25 = (data[10] << 8) | data[11]
                    pm10 = (data[12] << 8) | data[13]
    return pm25, pm10

# --- INITIALIZATION ---
connect_wifi()
mqtt_client = connect_mqtt()
print("Starting RoomLog MQTT Publisher...")

# --- CONTINUOUS LOGGING LOOP ---
while True:
    try:
        # 1. Read Dust
        p25, p10 = get_latest_dust()
        
        # 2. Read other sensors
        sensor_dht.measure()
        t = sensor_dht.temperature()
        h = sensor_dht.humidity()
        s_val = sound_adc.read()
        l_val = light_adc.read()
        
        # 3. Package Data into JSON (Now including your location!)
        payload_dict = {
            "pm25": p25 if p25 is not None else 0,
            "pm10": p10 if p10 is not None else 0,
            "light_lux": l_val,
            "noise_level": s_val,
            "temp_c": t,
            "humidity_perc": h,
            "lat": LAT,
            "lon": LON
        }
        
        payload_json = ujson.dumps(payload_dict)
        print("Publishing:", payload_json)
        
        # 4. Publish to MQTT
        mqtt_client.publish(MQTT_TOPIC, payload_json)
        
    except OSError as e:
        print("Network/MQTT Error:", e)
        try:
            connect_wifi()
            mqtt_client = connect_mqtt()
        except:
            print("Reconnection failed. Retrying in next loop...")
    except Exception as e:
        print("Sensor Error:", e)
    
    # Wait 30 seconds before sending the next reading
    time.sleep(30)