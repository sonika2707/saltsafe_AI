import { BelongsTo, Column, DataType, Default, ForeignKey, Model, Table } from 'sequelize-typescript';
import { UserModel } from './user.model';

@Table({ tableName: 'family_members', underscored: true })
export class FamilyMemberModel extends Model {
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID, primaryKey: true })
  declare id: string;

  @ForeignKey(() => UserModel)
  @Column({ type: DataType.UUID, allowNull: false })
  declare ownerUserId: string;

  @BelongsTo(() => UserModel)
  declare owner?: UserModel;

  @Column({ type: DataType.TEXT, allowNull: false })
  declare encryptedProfile: string;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare isDemoData: boolean;
}
