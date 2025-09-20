#!/usr/bin/env python3
"""
バッチユーザー追加スクリプト
テスト用の複数ユーザーを一括で追加します
"""

import sys
import os
from datetime import datetime

# プロジェクトのルートディレクトリをパスに追加
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.configs.database import get_psycopg_connection, test_connection, get_db_info

def add_users_batch(users_data):
    """
    複数のユーザーを一括でデータベースに追加する
    
    Args:
        users_data (list): (username, email)のタプルのリスト
    
    Returns:
        tuple: (成功数, 失敗数, 結果のリスト)
    """
    success_count = 0
    failure_count = 0
    results = []
    
    try:
        connection = get_psycopg_connection()
        cursor = connection.cursor()
        
        for username, email in users_data:
            try:
                insert_query = """
                INSERT INTO users (username, email, created_at, updated_at) 
                VALUES (%s, %s, %s, %s)
                RETURNING id, username, email, created_at;
                """
                
                current_time = datetime.now()
                cursor.execute(insert_query, (username, email, current_time, current_time))
                
                new_user = cursor.fetchone()
                connection.commit()
                
                result = {
                    'status': 'success',
                    'username': username,
                    'email': email,
                    'id': new_user[0],
                    'created_at': new_user[3]
                }
                results.append(result)
                success_count += 1
                print(f"✅ {username} ({email}) が追加されました (ID: {new_user[0]})")
                
            except Exception as e:
                connection.rollback()
                result = {
                    'status': 'failure',
                    'username': username,
                    'email': email,
                    'error': str(e)
                }
                results.append(result)
                failure_count += 1
                print(f"❌ {username} ({email}) の追加に失敗: {e}")
        
        cursor.close()
        connection.close()
        
    except Exception as e:
        print(f"❌ データベース接続エラー: {e}")
        failure_count = len(users_data)
    
    return success_count, failure_count, results

def main():
    """メイン関数"""
    print("📦 バッチユーザー追加スクリプト")
    print("=" * 50)
    
    # データベース接続情報を表示
    db_info = get_db_info()
    print(f"📊 接続先データベース情報:")
    print(f"   ホスト: {db_info['host']}:{db_info['port']}")
    print(f"   データベース: {db_info['database']}")
    print(f"   ユーザー: {db_info['user']}")
    print()
    
    # データベース接続テスト
    print("🔍 データベース接続をテストしています...")
    if not test_connection():
        print("❌ データベース接続に失敗しました。設定を確認してください。")
        return
    
    print("✅ データベース接続成功!")
    print()
    
    # テスト用ユーザーデータ
    test_users = [
        ("test_user_batch1", "batch1@example.com"),
        ("test_user_batch2", "batch2@example.com"),
        ("test_user_batch3", "batch3@example.com"),
        ("connection_test_user", "connection.test@example.com"),
        ("demo_user", "demo@example.com")
    ]
    
    print(f"➕ {len(test_users)}名のテストユーザーを追加します:")
    for username, email in test_users:
        print(f"   - {username} ({email})")
    print()
    
    # ユーザー追加実行
    print("🚀 ユーザー追加を開始します...")
    success_count, failure_count, results = add_users_batch(test_users)
    
    print()
    print("📊 追加結果:")
    print(f"   ✅ 成功: {success_count}名")
    print(f"   ❌ 失敗: {failure_count}名")
    print(f"   📋 合計: {len(test_users)}名")
    
    if failure_count > 0:
        print("\n❌ 失敗したユーザー:")
        for result in results:
            if result['status'] == 'failure':
                print(f"   - {result['username']} ({result['email']}): {result['error']}")

if __name__ == "__main__":
    main()
