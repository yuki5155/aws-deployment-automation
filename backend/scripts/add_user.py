#!/usr/bin/env python3
"""
ユーザー追加スクリプト
データベース接続テスト用のユーザーを追加します
"""

import sys
import os
from datetime import datetime

# プロジェクトのルートディレクトリをパスに追加
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.configs.database import get_psycopg_connection, test_connection, get_db_info

def add_user(username, email):
    """
    新しいユーザーをデータベースに追加する
    
    Args:
        username (str): ユーザー名
        email (str): メールアドレス
    
    Returns:
        bool: 成功時True、失敗時False
    """
    try:
        # データベース接続
        connection = get_psycopg_connection()
        cursor = connection.cursor()
        
        # ユーザー追加のSQL
        insert_query = """
        INSERT INTO users (username, email, created_at, updated_at) 
        VALUES (%s, %s, %s, %s)
        RETURNING id, username, email, created_at;
        """
        
        current_time = datetime.now()
        cursor.execute(insert_query, (username, email, current_time, current_time))
        
        # 結果を取得
        new_user = cursor.fetchone()
        connection.commit()
        
        print(f"✅ ユーザーが正常に追加されました:")
        print(f"   ID: {new_user[0]}")
        print(f"   ユーザー名: {new_user[1]}")
        print(f"   メール: {new_user[2]}")
        print(f"   作成日時: {new_user[3]}")
        
        cursor.close()
        connection.close()
        return True
        
    except Exception as e:
        print(f"❌ ユーザー追加に失敗しました: {e}")
        if 'connection' in locals():
            connection.rollback()
            connection.close()
        return False

def list_users():
    """
    現在のユーザー一覧を表示する
    """
    try:
        connection = get_psycopg_connection()
        cursor = connection.cursor()
        
        cursor.execute("SELECT id, username, email, created_at FROM users ORDER BY id;")
        users = cursor.fetchall()
        
        print("\n📋 現在のユーザー一覧:")
        print("-" * 60)
        for user in users:
            print(f"ID: {user[0]:3d} | ユーザー名: {user[1]:20s} | メール: {user[2]:30s} | 作成日: {user[3]}")
        print("-" * 60)
        print(f"合計: {len(users)}名")
        
        cursor.close()
        connection.close()
        
    except Exception as e:
        print(f"❌ ユーザー一覧取得に失敗しました: {e}")

def main():
    """メイン関数"""
    print("🔗 データベース接続テスト用ユーザー追加スクリプト")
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
    
    # 現在のユーザー一覧を表示
    list_users()
    print()
    
    # 対話的にユーザー情報を入力
    try:
        print("➕ 新しいユーザーを追加します")
        username = input("ユーザー名を入力してください: ").strip()
        if not username:
            print("❌ ユーザー名は必須です。")
            return
        
        email = input("メールアドレスを入力してください: ").strip()
        if not email or "@" not in email:
            print("❌ 有効なメールアドレスを入力してください。")
            return
        
        print()
        print(f"📝 入力内容の確認:")
        print(f"   ユーザー名: {username}")
        print(f"   メール: {email}")
        
        confirm = input("この内容で追加しますか？ (y/N): ").strip().lower()
        if confirm in ['y', 'yes']:
            success = add_user(username, email)
            if success:
                print()
                print("🎉 ユーザー追加が完了しました!")
                print()
                # 更新後のユーザー一覧を表示
                list_users()
            else:
                print("❌ ユーザー追加に失敗しました。")
        else:
            print("⏸️  ユーザー追加がキャンセルされました。")
            
    except KeyboardInterrupt:
        print("\n⏸️  操作がキャンセルされました。")
    except Exception as e:
        print(f"❌ エラーが発生しました: {e}")

if __name__ == "__main__":
    main()
