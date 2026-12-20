import { BelongsTo, Column, DataType, Default, ForeignKey, Model, Table } from 'sequelize-typescript';
import { FamilyMemberModel } from './family-member.model';

@Table({ tableName: 'member_medicines', underscored: true })
export class MemberMedicineModel extends Model {
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID, primaryKey: true })
  declare id: string;

  @ForeignKey(() => FamilyMemberModel)
  @Column({ type: DataType.UUID, allowNull: false })
  declare familyMemberId: string;

  @BelongsTo(() => FamilyMemberModel)
  declare familyMember?: FamilyMemberModel;

  @Column({ type: DataType.TEXT, allowNull: false })
  declare encryptedPayload: string;

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare active: boolean;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare isDemoData: boolean;
}
