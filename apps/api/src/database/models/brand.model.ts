import { Column, DataType, Default, Model, Table, Unique } from 'sequelize-typescript';

export interface ParsedSalt {
  ingredient: string;
  strength: string;
  numericValue: number | null;
  unit: string | null;
}

@Table({ tableName: 'brands', underscored: true })
export class BrandModel extends Model {
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID, primaryKey: true })
  declare id: string;

  @Unique
  @Column({ type: DataType.STRING(255), allowNull: false })
  declare brandName: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  declare dosageForm: string;

  @Column({ type: DataType.STRING(255), allowNull: false })
  declare manufacturer: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  declare saltsRaw: string;

  @Column({ type: DataType.JSONB, allowNull: false })
  declare saltsJson: ParsedSalt[];

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare isDemoData: boolean;
}
