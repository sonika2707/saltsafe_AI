import { Column, DataType, Default, Model, Table } from 'sequelize-typescript';

@Table({ tableName: 'interactions', underscored: true })
export class InteractionModel extends Model {
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID, primaryKey: true })
  declare id: string;

  @Column({ type: DataType.STRING(255), allowNull: false })
  declare ingredientA: string;

  @Column({ type: DataType.STRING(255), allowNull: false })
  declare ingredientB: string;

  @Column({ type: DataType.ENUM('drug-drug', 'herb-drug'), allowNull: false })
  declare type: 'drug-drug' | 'herb-drug';

  @Column({ type: DataType.ENUM('major', 'moderate', 'minor'), allowNull: false })
  declare severity: 'major' | 'moderate' | 'minor';

  @Column({ type: DataType.TEXT, allowNull: false })
  declare summary: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  declare source: string;

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare isDemoData: boolean;
}
