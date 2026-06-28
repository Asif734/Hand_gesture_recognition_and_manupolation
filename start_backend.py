#!/usr/bin/env python3
"""
Backend Startup Script - Simple Python runner
Run this to start the FastAPI backend directly without shell scripts
"""

import subprocess
import sys
import os
from pathlib import Path

def main():
    # Change to backend directory
    backend_dir = Path(__file__).parent / "backend"
    os.chdir(backend_dir)
    
    print("🚀 Starting AirControl - Gesture Detection Backend")
    print("=" * 50)
    
    # Check Python version
    if sys.version_info < (3, 11):
        print("❌ Error: Python 3.11 or higher required")
        print(f"   Current version: {sys.version_info.major}.{sys.version_info.minor}")
        sys.exit(1)
    
    print(f"✓ Python {sys.version_info.major}.{sys.version_info.minor}")
    
    # Create virtual environment if needed
    venv_path = backend_dir / "venv"
    if not venv_path.exists():
        print("📦 Creating virtual environment...")
        subprocess.run([sys.executable, "-m", "venv", "venv"], check=True)
        print("✓ Virtual environment created")
    
    # Activate virtual environment and install dependencies
    if sys.platform == "win32":
        activate_script = venv_path / "Scripts" / "activate.bat"
        pip_exe = venv_path / "Scripts" / "pip.exe"
        python_exe = venv_path / "Scripts" / "python.exe"
    else:
        activate_script = venv_path / "bin" / "activate"
        pip_exe = venv_path / "bin" / "pip"
        python_exe = venv_path / "bin" / "python"
    
    print("📚 Installing dependencies...")
    subprocess.run([str(pip_exe), "install", "-q", "-r", "requirements.txt"], check=True)
    print("✓ Dependencies installed")
    
    print("\n🌐 Starting FastAPI server...")
    print("   API Documentation: http://localhost:8000/docs")
    print("   Health Check: http://localhost:8000/api/gestures/health")
    print("   Press Ctrl+C to stop\n")
    
    # Start the server
    subprocess.run(
        [str(python_exe), "-m", "uvicorn", "app.main:app", "--reload"],
        check=False
    )

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\n🛑 Backend stopped")
        sys.exit(0)
    except Exception as e:
        print(f"\n❌ Error: {e}")
        sys.exit(1)
