import { Construct } from 'constructs';

/**
 * すべてのカスタムConstructsの抽象基底クラス
 * 共通のパターンとライフサイクルを提供
 * 
 * ## 規約: サブクラスは必ずstatic buildメソッドを実装すること
 * 
 * ```typescript
 * export class MyConstruct extends BaseConstruct<MyProps, MyResource> {
 *   // 必須: static buildメソッド
 *   public static build(...args): MyConstruct {
 *     return new MyConstruct(...);
 *   }
 *   
 *   // 必須: createResourceメソッド
 *   protected createResource(props: MyProps): MyResource {
 *     return new MyResource(...);
 *   }
 * }
 * ```
 */
export abstract class BaseConstruct<TProps, TResource> extends Construct {
  /**
   * リソースを作成する抽象メソッド
   * サブクラスで実装必須
   */
  protected abstract createResource(props: TProps): TResource;

  constructor(scope: Construct, id: string, props: TProps) {
    super(scope, id);
    this.validateProps(props);
  }

  /**
   * Props検証（オーバーライド可能）
   */
  protected validateProps(props: TProps): void {
    // デフォルトは何もしない
    // 必要に応じてサブクラスでオーバーライド
  }

  /**
   * 必須フィールドの検証ヘルパー
   */
  protected validateRequiredFields<T extends object>(
    obj: T, 
    fields: (keyof T)[]
  ): void {
    for (const field of fields) {
      if (!obj[field]) {
        throw new Error(
          `${String(field)} is required for ${this.constructor.name}`
        );
      }
    }
  }
}
